import React, {use, useEffect} from 'react'
import {
    Alert,
    Box,
    FormControlLabel,
    InputAdornment,
    SxProps,
    ToggleButton,
    ToggleButtonGroup,
    Button,
} from '@mui/material'
import {LinkedEntityTypeEnum, MultichoiceFilterTypeEnum, MultigetCriterion} from '../filters/types'
import {useTranslation} from 'react-i18next'
import {AbstractEntity} from '../../../common/paynet/type'
import PneModalActions from '../../PneModalActions'
import PneSwitch from '../../PneSwitch'
import PneTextField from '../../PneTextField'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import type {Theme} from '@mui/material/styles'
import {searchUITabsGroupSx} from '../tabsGroupSx'
import {SearchUIDefaultsContext} from '../SearchUIProvider'
import {useMultigetSelectStore} from './state/store'
import {MultigetSearchLabel} from './state/type'
import {MultigetSelectTable} from './MultigetSelectTable'
import {MULTIGET_PAGE_SIZE} from './constants'
import {createAutoTestAttributes} from '../../AutoTestAttribute'

const CRITERION_MULTIGET_MODE_AUTOTEST_ID = 'criterion-multiget-mode'
const CRITERION_MULTIGET_ONLY_ENABLED_AUTOTEST_ID = 'criterion-multiget-only-enabled'
const CRITERION_MULTIGET_SEARCH_AUTOTEST_ID = 'criterion-multiget-search'
const CRITERION_MULTIGET_SEARCH_LABEL_AUTOTEST_ID = 'criterion-multiget-search-label'

export type MultigetSelectProps = {
    multigetCriterion: MultigetCriterion
    linkedMultigetCriteria: MultigetCriterion[]
    onSave: (criterion: MultigetCriterion) => void
    onCancel: () => void
    actionsPlacement?: 'inline' | 'external'
}

export type MultigetSelectActionsProps = Pick<MultigetSelectProps, 'multigetCriterion' | 'onCancel' | 'onSave'> & {
    sx?: SxProps
}

export const MultigetSelect = (props: MultigetSelectProps) => {
    const {multigetCriterion, linkedMultigetCriteria, actionsPlacement = 'inline'} = props
    const {t} = useTranslation()
    const {getMatchLinkedItems} = use(SearchUIDefaultsContext)

    const filterType = useMultigetSelectStore()(s => s.filterType)
    const onlyEnabledStatus = useMultigetSelectStore()(s => s.onlyEnabledStatus)
    const searchString = useMultigetSelectStore()(s => s.searchString)
    // A value copied from a table often brings a space, tab or no-break space at its edges, and the server then
    // finds nothing; the field keeps them while typing, the search goes without them (#174531).
    const searchQuery = searchString.trim()
    const searchLabel = useMultigetSelectStore()(s => s.searchLabel)
    const currentPage = useMultigetSelectStore()(s => s.currentPage)
    const setFilterType = useMultigetSelectStore()(s => s.setFilterType)
    const setOnlyEnabledStatus = useMultigetSelectStore()(s => s.setOnlyEnabledStatus)
    const setSearchString = useMultigetSelectStore()(s => s.setSearchString)
    const setSearchLabel = useMultigetSelectStore()(s => s.setSearchLabel)
    const setAvailableItems = useMultigetSelectStore()(s => s.setAvailableItems)
    const setSelectedItems = useMultigetSelectStore()(s => s.setSelectedItems)
    const setCurrentPage = useMultigetSelectStore()(s => s.setCurrentPage)
    const setHasNextPage = useMultigetSelectStore()(s => s.setHasNextPage)
    const setLoading = useMultigetSelectStore()(s => s.setLoading)

    useEffect(() => {
        setFilterType(multigetCriterion.filterType)
    }, [multigetCriterion.filterType])

    useEffect(() => {
        setSelectedItems(parseInitialSelectedEntities(multigetCriterion))
    }, [multigetCriterion.filterType, multigetCriterion.deselectedItems, multigetCriterion.deselectedItemNames])

    useEffect(() => {
        // Answers come back in any order, and only the latest request may fill the list: a slow earlier one
        // (the empty search of a dialog just opened) replaced the result of a value pasted meanwhile (#174531).
        let latest = true
        setLoading(true)
        getMatchLinkedItems({
            type: multigetCriterion.entityType,
            searchString: searchLabel !== 'all' ? searchLabel + ':' + searchQuery : searchQuery,
            status: onlyEnabledStatus ? 'E' : null,
            startRow: (currentPage - 1) * MULTIGET_PAGE_SIZE,
            numRows: MULTIGET_PAGE_SIZE,
            criteria: linkedMultigetCriteria,
        })
            .then(entities => {
                if (!latest) {
                    return
                }
                if (!entities.length && currentPage > 1) {
                    setCurrentPage(1)
                } else {
                    setAvailableItems(entities)
                    setLoading(false)
                }
                setHasNextPage(entities.length > MULTIGET_PAGE_SIZE)
            })
            .catch((error: unknown) => {
                // The application shows the error of its request; the list is free to ask again.
                console.error(error)
                if (latest) {
                    setLoading(false)
                }
            })

        return () => {
            latest = false
        }
    }, [searchQuery, searchLabel, filterType, currentPage, onlyEnabledStatus, linkedMultigetCriteria])

    const onExcludeClick = () => {
        setSelectedItems([])
        setFilterType(MultichoiceFilterTypeEnum.ALL)
    }

    const onIncludeClick = () => {
        setSelectedItems([])
        setFilterType(MultichoiceFilterTypeEnum.NONE)
    }

    const onSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setSearchString(event.target.value)
    }

    const showGateSearchLabels = multigetCriterion.entityType === LinkedEntityTypeEnum.GATE
    const statusMakesSense = [
        LinkedEntityTypeEnum.PROCESSOR,
        LinkedEntityTypeEnum.GATE,
        LinkedEntityTypeEnum.PROJECT,
        LinkedEntityTypeEnum.ENDPOINT,
        LinkedEntityTypeEnum.MERCHANT,
        LinkedEntityTypeEnum.RESELLER,
        LinkedEntityTypeEnum.COMPANY,
    ].some(type => type === multigetCriterion.entityType)

    const showPoorSearchEngineImplementationAlert = /\s/.test(searchQuery) && searchLabel !== 'all'
    const poorSearchEngineImplementationAlert = t('react.searchUI.poorSearchEngine')

    return (
        <>
            <Box sx={{display: 'flex', flexDirection: 'column', rowGap: '16px'}}>
                <Box sx={topRowSx}>
                    <ToggleButtonGroup
                        value={filterType}
                        exclusive
                        onChange={(_event, value: MultichoiceFilterTypeEnum) => {
                            if (value === 'NONE') {
                                onIncludeClick()
                            } else {
                                onExcludeClick()
                            }
                        }}
                        size='small'
                        sx={[searchUITabsGroupSx, mainToggleGroupSx] as SxProps<Theme>}
                    >
                        <ToggleButton
                            {...createAutoTestAttributes(
                                CRITERION_MULTIGET_MODE_AUTOTEST_ID,
                                MultichoiceFilterTypeEnum.NONE,
                            )}
                            value={MultichoiceFilterTypeEnum.NONE}
                            sx={toggleSx}
                        >
                            {t('react.searchUI.include')}
                        </ToggleButton>
                        <ToggleButton
                            {...createAutoTestAttributes(
                                CRITERION_MULTIGET_MODE_AUTOTEST_ID,
                                MultichoiceFilterTypeEnum.ALL,
                            )}
                            value={MultichoiceFilterTypeEnum.ALL}
                            sx={toggleSx}
                        >
                            {t('react.searchUI.exclude')}
                        </ToggleButton>
                    </ToggleButtonGroup>
                    {statusMakesSense ? (
                        <FormControlLabel
                            label={t('react.searchUI.onlyEnabledStatus')}
                            control={
                                <PneSwitch
                                    checked={onlyEnabledStatus}
                                    onChange={e => setOnlyEnabledStatus(e.target.checked)}
                                    slotProps={{
                                        input: createAutoTestAttributes(CRITERION_MULTIGET_ONLY_ENABLED_AUTOTEST_ID),
                                    }}
                                />
                            }
                        />
                    ) : null}
                </Box>
                <Box sx={searchRowSx}>
                    <PneTextField
                        size='medium'
                        value={searchString}
                        onChange={onSearchChange}
                        placeholder={t('search')}
                        fullWidth
                        slotProps={{
                            htmlInput: {
                                ...createAutoTestAttributes(CRITERION_MULTIGET_SEARCH_AUTOTEST_ID),
                                'aria-label': t('search'),
                            },
                            input: {
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <SearchRoundedIcon sx={{fontSize: 16}} />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                    {showGateSearchLabels ? (
                        <ToggleButtonGroup
                            value={searchLabel}
                            exclusive
                            onChange={(_event, value: MultigetSearchLabel | null) => {
                                if (value !== null) {
                                    setSearchLabel(value)
                                }
                            }}
                            sx={[searchUITabsGroupSx, searchLabelToggleGroupSx] as SxProps<Theme>}
                            size='small'
                        >
                            <ToggleButton
                                {...createAutoTestAttributes(CRITERION_MULTIGET_SEARCH_LABEL_AUTOTEST_ID, 'all')}
                                value={'all' satisfies MultigetSearchLabel}
                                sx={toggleSx}
                            >
                                {t('react.searchUI.all')}
                            </ToggleButton>
                            <ToggleButton
                                {...createAutoTestAttributes(CRITERION_MULTIGET_SEARCH_LABEL_AUTOTEST_ID, 'mid')}
                                value={'mid' satisfies MultigetSearchLabel}
                                sx={toggleSx}
                            >
                                {t('MID')}
                            </ToggleButton>
                            <ToggleButton
                                {...createAutoTestAttributes(CRITERION_MULTIGET_SEARCH_LABEL_AUTOTEST_ID, 'descriptor')}
                                value={'descriptor' satisfies MultigetSearchLabel}
                                sx={toggleSx}
                            >
                                {t('react.searchUI.descriptor')}
                            </ToggleButton>
                        </ToggleButtonGroup>
                    ) : null}
                </Box>
                {showPoorSearchEngineImplementationAlert ? (
                    <Alert severity='warning'>{poorSearchEngineImplementationAlert}</Alert>
                ) : null}
                <MultigetSelectTable />
            </Box>
            {actionsPlacement === 'inline' && (
                <MultigetSelectActions
                    multigetCriterion={multigetCriterion}
                    onCancel={props.onCancel}
                    onSave={props.onSave}
                    sx={{mt: '15px'}}
                />
            )}
        </>
    )
}

export const MultigetSelectActions = (props: MultigetSelectActionsProps) => {
    const {multigetCriterion, onCancel, onSave, sx} = props
    const {t} = useTranslation()
    const filterType = useMultigetSelectStore()(s => s.filterType)
    const searchString = useMultigetSelectStore()(s => s.searchString)
    const selectedItems = useMultigetSelectStore()(s => s.selectedItems)
    const setCurrentPage = useMultigetSelectStore()(s => s.setCurrentPage)

    const getSelectedItemsByFilterType = (): AbstractEntity[] => {
        return filterType === MultichoiceFilterTypeEnum.ALL ? [] : selectedItems
    }

    const getDeselectedItemsByFilterType = (): AbstractEntity[] => {
        return filterType === MultichoiceFilterTypeEnum.ALL ? selectedItems : []
    }

    const getCurrentMultigetCriterion = (): MultigetCriterion => ({
        entityType: multigetCriterion.entityType,
        filterType,
        // The saved criterion searches without the edge spaces too, as the list in the dialog did.
        searchString: searchString.trim(),
        selectedItems: getSelectedItemsByFilterType()
            .map(e => e.id)
            .join(','),
        selectedItemNames: getSelectedItemsByFilterType()
            .map(e => e.displayName)
            .join(','),
        deselectedItems: getDeselectedItemsByFilterType()
            .map(e => e.id)
            .join(','),
        deselectedItemNames: getDeselectedItemsByFilterType()
            .map(e => e.displayName)
            .join(','),
    })

    const onSaveClick = () => {
        setCurrentPage(1)
        onSave(getCurrentMultigetCriterion())
    }

    const onCancelClick = () => {
        setCurrentPage(1)
        onCancel()
    }

    return (
        <PneModalActions
            sx={sx}
            secondary={
                <Button size='medium' variant='soft' onClick={onCancelClick}>
                    {t('cancel')}
                </Button>
            }
            primary={
                <Button variant='contained' size='medium' onClick={onSaveClick}>
                    {t('save')}
                </Button>
            }
        />
    )
}

const parseInitialSelectedEntities = (multigetCriterion: MultigetCriterion): AbstractEntity[] => {
    let selectedIds: string[]
    let selectedNames: string[]
    if (multigetCriterion.filterType === MultichoiceFilterTypeEnum.ALL) {
        selectedIds = multigetCriterion.deselectedItems.split(',')
        selectedNames = multigetCriterion.deselectedItemNames.split(',')
    } else {
        selectedIds = multigetCriterion.selectedItems.split(',')
        selectedNames = multigetCriterion.selectedItemNames.split(',')
    }
    const entities: AbstractEntity[] = []

    for (let i = 0; i < selectedIds.length; i++) {
        if (selectedIds[i]) {
            entities.push({
                id: parseInt(selectedIds[i]),
                displayName: selectedNames[i],
            })
        }
    }
    return entities
}

const toggleSx: SxProps = {
    flex: 1,
}

const topRowSx: SxProps = {
    display: 'flex',
    flexDirection: {xs: 'column', sm: 'row'},
    justifyContent: 'space-between',
    rowGap: '12px',
    alignItems: {xs: 'flex-start', sm: 'center'},
}

const mainToggleGroupSx: SxProps = {
    width: {xs: '100%', sm: 'auto'},
    flexWrap: 'nowrap',
}

const searchRowSx: SxProps = {
    display: 'flex',
    flexDirection: {xs: 'column', sm: 'row'},
    columnGap: {xs: 0, sm: '16px'},
    rowGap: {xs: '12px', sm: 0},
}

const searchLabelToggleGroupSx: SxProps = {
    display: 'flex',
    flex: {xs: 'unset', sm: '0 0 1'},
    width: {xs: '100%', sm: 'auto'},
    flexWrap: 'nowrap',
}
