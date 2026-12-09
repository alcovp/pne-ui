import {
    SearchUIFiltersActions,
    SearchUIFiltersState,
    SearchUIFiltersStore,
    SearchUIPrefetchedTransactionSessionStatuses,
    SearchUIRetentionSnapshot,
} from './type'
import type {SearchUIDefaults} from '../../SearchUIProvider'
import {
    AbstractEntity,
    AbstractEntityAllableCollection,
    AllableCollection,
    AutoCompleteChoice,
    exhaustiveCheck,
    Status,
    ZustandStoreGet,
    ZustandStoreImmerSet,
} from '../../../..'
import {
    CountryAllableCollection,
    CUSTOMER_LEVEL_DEPENDENCIES,
    CriterionTypeEnum,
    DateRangeSpec,
    ExactCriterionSearchLabelEnum,
    Grouping,
    GroupingDateType,
    GroupingType,
    LinkedEntityTypeEnum,
    MarkerStatusCriterion,
    MultichoiceFilterTypeEnum,
    MultigetCriterion,
    OrderSearchLabel,
    OtpStatusCriterion,
    OtpStatusSearchValue,
    SearchCriteria,
    SearchUIConditions,
    SearchUITemplate,
    StatusCriterion,
    ThreeDCriterionEnum,
    TransactionSessionGroup,
    TransactionSessionStatus,
    TransactionSessionStatuses,
} from '../types'
import {
    getCriteriaWithAvailabilityRules,
    isCriterionAvailable,
} from '../criterionAvailability'
import {
    getSearchUIFiltersInitialState,
    getSearchUIInitialGrouping,
    getSearchUIInitialProjectCurrency,
    getSearchUIInitialSearchCriteria,
    searchUICountriesInitialAllableCollection,
    searchUIInitialAllableCollection,
    getSearchUIInitialDateFrom,
    getSearchUIInitialDateTo,
} from './initial'
import { WritableDraft } from 'immer/src/internal'
// import {raiseUIError} from '../../../../../error';
import dayjs, { Dayjs } from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import isoWeek from 'dayjs/plugin/isoWeek'
import cloneDeep from 'lodash/cloneDeep'
import isEqual from 'lodash/isEqual'
import pick from 'lodash/pick'
import {
    applyDateOnlyTimeZone,
    createDateOnlyPickerDate,
    createDateOnlySearchDate,
    createDateOnlySearchEndExclusiveDate,
    getDateIndependentBound,
    isValidSearchUIDate,
    resolveDateOnlyTimeZone,
    reviveSearchUIDate,
    SEARCH_UI_NON_EXACT_DEFAULT_TIME_ZONE,
} from '../dateRangeTimeZone'
import { getConcreteCustomerLevelMerchantId } from '../customerLevelDependencies'
import { getLinkedEntityTypeByCriterion, isLinkedEntityCriterionActive } from '../linkedEntityCriteria'
import {
    extractRestrictedEntityIds,
    normalizeRestrictedEntityCollection,
} from '../entityOptionRestriction'
import { isSearchUIRetentionSnapshotCompatible } from './retention'
import {
    discardLegacyLastSearchUITemplateName,
    forgetLastSearchUITemplateName,
    readLastSearchUITemplateName,
    rememberLastSearchUITemplateName,
} from '../templateStorage'
import {
    validateSearchUIFiltersState,
    type SearchUIValidationResult,
} from '../validation'

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(isoWeek)

const isConfiguredCriterion = (
    draft: WritableDraft<SearchUIFiltersStore>,
    criterion: CriterionTypeEnum,
): boolean => draft.possibleCriteria.includes(criterion) || draft.predefinedCriteria.includes(criterion)

const getInitialMultigetCriterion = (entityType: LinkedEntityTypeEnum): MultigetCriterion => ({
    entityType: entityType,
    filterType: MultichoiceFilterTypeEnum.NONE,
    searchString: '',
    selectedItems: '',
    selectedItemNames: '',
    deselectedItems: '',
    deselectedItemNames: '',
})

const normalizeMultigetCriterion = (multigetCriterion: MultigetCriterion): MultigetCriterion => {
    const initialCriterion = getInitialMultigetCriterion(multigetCriterion.entityType)
    return {
        ...initialCriterion,
        ...multigetCriterion,
        filterType: multigetCriterion.filterType ?? initialCriterion.filterType,
        searchString: multigetCriterion.searchString ?? initialCriterion.searchString,
        selectedItems: multigetCriterion.selectedItems ?? initialCriterion.selectedItems,
        selectedItemNames: multigetCriterion.selectedItemNames ?? initialCriterion.selectedItemNames,
        deselectedItems: multigetCriterion.deselectedItems ?? initialCriterion.deselectedItems,
        deselectedItemNames: multigetCriterion.deselectedItemNames ?? initialCriterion.deselectedItemNames,
    }
}

/** JSON brought the dates of a saved template as strings; the state and the date field hold Date objects. */
const reviveDateRangeSpec = (spec: DateRangeSpec): DateRangeSpec => ({
    ...spec,
    dateFrom: reviveSearchUIDate(spec.dateFrom),
    dateTo: reviveSearchUIDate(spec.dateTo),
})

const normalizeSearchUITemplate = (template: SearchUITemplate): SearchUITemplate => {
    // An old template may carry no date range at all; the defaults fill it in when it is applied.
    const {dateRangeSpec} = template.searchConditions

    return {
        ...template,
        searchConditions: {
            ...template.searchConditions,
            multigetCriteria: (template.searchConditions.multigetCriteria ?? []).map(normalizeMultigetCriterion),
            ...(dateRangeSpec ? {dateRangeSpec: reviveDateRangeSpec(dateRangeSpec)} : {}),
        },
    }
}

const orderTemplatesByName = (
    templates: SearchUITemplate[],
    templateNames: string[],
): SearchUITemplate[] => {
    const positions = new Map(templateNames.map((name, index) => [name, index]))
    const positionOf = (template: SearchUITemplate, index: number) =>
        positions.get(template.name) ?? templateNames.length + index

    return templates
        .map((template, index) => ({template, position: positionOf(template, index)}))
        .sort((left, right) => left.position - right.position)
        .map(({template}) => template)
}

const sanitizeMultigetCriteria = (
    incoming: MultigetCriterion[],
    activeCriteria: CriterionTypeEnum[],
): MultigetCriterion[] => {
    if (!incoming.length) {
        return []
    }

    const allowedEntityTypes = new Set(
        activeCriteria
            .map(getLinkedEntityTypeByCriterion)
            .filter((entityType): entityType is LinkedEntityTypeEnum => entityType !== null),
    )

    if (!allowedEntityTypes.size) {
        return []
    }

    const uniqueByEntity = new Map<LinkedEntityTypeEnum, MultigetCriterion>()

    incoming.forEach(multigetCriterion => {
        if (!allowedEntityTypes.has(multigetCriterion.entityType)) {
            return
        }

        if (!uniqueByEntity.has(multigetCriterion.entityType)) {
            uniqueByEntity.set(multigetCriterion.entityType, normalizeMultigetCriterion(multigetCriterion))
        }
    })

    return Array.from(uniqueByEntity.values())
}

type SearchUIUpdateOptions = {
    forceSearch?: boolean
}

type SearchUIConditionsUpdateOptions = SearchUIUpdateOptions & {
    resetTemplate?: boolean
}

const addCriterionReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    criterion: CriterionTypeEnum,
    configuredOnly = false,
): void => {
    if (configuredOnly && !isConfiguredCriterion(draft, criterion)) {
        return
    }

    if (draft.criteria.includes(criterion)) {
        const entityType = getLinkedEntityTypeByCriterion(criterion)
        if (
            entityType !== null
            && !draft.multigetCriteria.some(multigetCriterion => multigetCriterion.entityType === entityType)
        ) {
            draft.multigetCriteria.push(getInitialMultigetCriterion(entityType))
        }
        return
    }

    draft.criteria.push(criterion)
    addInitialMultigetCriterionReducer(draft, criterion)
}

const ensureCustomerLevelDependenciesReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
): void => {
    if (!draft.criteria.includes(CriterionTypeEnum.CUSTOMER_LEVEL)) {
        return
    }

    CUSTOMER_LEVEL_DEPENDENCIES.forEach(dependency => addCriterionReducer(draft, dependency, true))
}

const normalizeRestrictedTransactionTypesReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
): void => {
    const allowedTransactionTypes = draft.prefetchedData.allowedTransactionTypes
    if (allowedTransactionTypes === undefined) {
        return
    }

    draft.transactionTypes = normalizeRestrictedEntityCollection(
        draft.transactionTypes,
        allowedTransactionTypes,
    )
}

const applyConditionsReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    conditions: Partial<SearchUIConditions>,
): void => {
    const {
        criteria: incomingCriteria,
        multigetCriteria: incomingMultigetCriteria,
        ...rest
    } = conditions

    const prevCriteria = draft.criteria.slice()

    Object.assign(draft, rest)

    if (incomingCriteria !== undefined) {
        const allowedCriteria = new Set([
            ...draft.predefinedCriteria,
            ...draft.possibleCriteria,
        ])

        const sanitizedIncoming = Array.from(new Set(
            incomingCriteria.filter(criterion => allowedCriteria.has(criterion)),
        ))

        const mergedCriteria = Array.from(new Set([
            ...draft.predefinedCriteria,
            ...sanitizedIncoming,
        ]))

        const removedCriteria = prevCriteria.filter(criterion => !mergedCriteria.includes(criterion))
        removedCriteria.forEach(criterion => {
            clearCriterionReducer(draft, criterion)
        })

        const addedCriteria = mergedCriteria.filter(criterion => !prevCriteria.includes(criterion))

        if (incomingMultigetCriteria === undefined) {
            addedCriteria.forEach(criterion => {
                addInitialMultigetCriterionReducer(draft, criterion)
            })
        }

        draft.criteria = mergedCriteria
    }

    if (incomingMultigetCriteria !== undefined) {
        const sanitizedMultigetCriteria = sanitizeMultigetCriteria(
            incomingMultigetCriteria,
            draft.criteria,
        )

        const missingEntityTypes = draft.criteria
            .map(getLinkedEntityTypeByCriterion)
            .filter((entityType): entityType is LinkedEntityTypeEnum => entityType !== null)
            .filter(entityType => !sanitizedMultigetCriteria.some(item => item.entityType === entityType))

        missingEntityTypes.forEach(entityType => {
            sanitizedMultigetCriteria.push(getInitialMultigetCriterion(entityType))
        })

        draft.multigetCriteria = sanitizedMultigetCriteria
    }

    ensureCustomerLevelDependenciesReducer(draft)
    normalizeRestrictedTransactionTypesReducer(draft)
}

/**
 * Back to what the page started with: its predefined criteria and `initialSearchConditions`, without
 * a template. The conditions go the way an applied template's do, so the multiget entries, the customer
 * level dependencies and the restricted transaction types come out as on the first load.
 */
const resetToPageDefaultsReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    pageDefaults: Partial<SearchUIConditions>,
): void => {
    draft.template = null
    draft.templateBaseline = null
    draft.activeTemplateName = null
    applyConditionsReducer(draft, {
        ...getSearchUIInitialSearchCriteria(draft.defaults),
        exactSearchLabel: draft.exactSearchLabels[0],
        ...pageDefaults,
        criteria: pageDefaults.criteria ?? [],
    })
    refillTransactionSessionStatusesReducer(draft)
}

/** The first load fills an empty statuses list from the prefetched ones; a reset or a re-added criterion gets the same. */
const refillTransactionSessionStatusesReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
): void => {
    if (
        !draft.criteria.includes(CriterionTypeEnum.TRANSACTION_SESSION_STATUS)
        || draft.transactionSessionStatuses.length > 0
    ) {
        return
    }

    const prefetched = draft.prefetchedData.transactionSessionStatuses?.get(draft.transactionSessionStatusGroup)
    if (prefetched === undefined) {
        // Not loaded yet: the load fills them in, as on the first visit.
        draft.prefetchedDataMeta.transactionSessionStatusesPrefilled = false
        return
    }

    draft.transactionSessionStatuses = copyTransactionSessionStatuses(prefetched)
}

const restoreAppliedSearchCriteria = (
    snapshot: SearchUIRetentionSnapshot,
    retainedDraftSearchCriteria: SearchCriteria,
    currentSearchCriteria: SearchCriteria,
): SearchCriteria => {
    if (!snapshot.hasUnappliedFilters || !snapshot.appliedSearchCriteria) {
        return currentSearchCriteria
    }

    const retainedDraftWithoutDates = {
        ...retainedDraftSearchCriteria,
        dateFrom: currentSearchCriteria.dateFrom,
        dateTo: currentSearchCriteria.dateTo,
    }

    if (!isEqual(retainedDraftWithoutDates, currentSearchCriteria)) {
        return currentSearchCriteria
    }

    return {
        ...cloneDeep(snapshot.appliedSearchCriteria),
        dateFrom: isEqual(snapshot.appliedSearchCriteria.dateFrom, retainedDraftSearchCriteria.dateFrom)
            ? currentSearchCriteria.dateFrom
            : snapshot.appliedSearchCriteria.dateFrom,
        dateTo: isEqual(snapshot.appliedSearchCriteria.dateTo, retainedDraftSearchCriteria.dateTo)
            ? currentSearchCriteria.dateTo
            : snapshot.appliedSearchCriteria.dateTo,
    }
}

export const getSearchUIFiltersActions = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
): SearchUIFiltersActions => ({
    setInitialState: (
        state: Partial<SearchUIFiltersState> & Pick<SearchUIFiltersState, 'defaults'>,
        retainedSnapshot?: SearchUIRetentionSnapshot,
        options?: {
            templates?: SearchUITemplate[]
            initialTemplate?: SearchUITemplate
            initialConditions?: Partial<SearchUIConditions>
        },
    ) => {
        const normalizedTemplates = options?.templates?.map(normalizeSearchUITemplate)
        const normalizedInitialTemplate = options?.initialTemplate === undefined
            ? undefined
            : normalizedTemplates?.find(template => template.name === options.initialTemplate?.name)
                ?? normalizeSearchUITemplate(options.initialTemplate)

        set((draft) => {
            const initialState = {
                ...draft,
                ...getSearchUIFiltersInitialState(),
                ...getSearchUIInitialSearchCriteria(state.defaults),
                ...state,
            }

            Object.assign(draft, initialState)
            // The host may hand one array over as both; keep them apart and leave the host's array alone.
            draft.criteria = [...draft.criteria]
            draft.predefinedCriteria = [...draft.predefinedCriteria]

            if (normalizedTemplates !== undefined) {
                draft.templates = normalizedTemplates
            }

            ensureCustomerLevelDependenciesReducer(draft)

            if (options?.initialConditions !== undefined) {
                applyConditionsReducer(draft, options.initialConditions)
            } else if (retainedSnapshot && isSearchUIRetentionSnapshotCompatible(retainedSnapshot, initialState)) {
                applyConditionsReducer(draft, retainedSnapshot.searchConditions)
                draft.activeTemplateName = retainedSnapshot.activeTemplateName
                // The template itself comes back with loadTemplates, still measured against this.
                draft.templateBaseline = retainedSnapshot.templateBaseline ?? null
                draft.restoredFromRetention = true
            } else if (normalizedInitialTemplate !== undefined) {
                const defaults = getSearchUIInitialSearchCriteria(draft.defaults)
                Object.assign(draft, defaults)
                draft.template = normalizedInitialTemplate
                draft.activeTemplateName = normalizedInitialTemplate.name
                applyConditionsReducer(draft, {
                    ...defaults,
                    ...normalizedInitialTemplate.searchConditions,
                })
            }

            normalizeRestrictedTransactionTypesReducer(draft)
            draft.initialized = true
        })

        const retainedDraftSearchCriteria = get().restoredFromRetention
            ? extractSearchCriteriaFromState(get())
            : null

        syncCriterionAvailability(set, get)
        normalizeRetainedDateRange(set, get)
        if (!get().restoredFromRetention) {
            // A relative range takes the dates of the configured time zone here, as whenever it is set later.
            normalizeRelativeDateRange(set, get)
        }
        ensureTransactionSessionStatusesPrefetched(set, get)
        if (!get().restoredFromRetention) {
            captureTemplateBaseline(set, get)
        }
        const validationResult = syncValidation(set, get, true)

        if (get().restoredFromRetention && retainedSnapshot && retainedDraftSearchCriteria) {
            const currentSearchCriteria = extractSearchCriteriaFromState(get())
            const appliedSearchCriteria = get().config?.manualSearch
                ? restoreAppliedSearchCriteria(
                    retainedSnapshot,
                    retainedDraftSearchCriteria,
                    currentSearchCriteria,
                )
                : currentSearchCriteria

            if (!validationResult.isValid) {
                const retainedAppliedSearchCriteria = get().config?.manualSearch
                    ? retainedSnapshot.appliedSearchCriteria
                    : null
                set(draft => {
                    draft.prevSearchCriteria = retainedAppliedSearchCriteria
                    draft.appliedSearchCriteria = retainedAppliedSearchCriteria
                    draft.hasUnappliedFilters = true
                })
                return
            }

            get().onFiltersUpdate(appliedSearchCriteria)
            set((draft) => {
                draft.prevSearchCriteria = currentSearchCriteria
                draft.appliedSearchCriteria = appliedSearchCriteria
                draft.hasUnappliedFilters = !!draft.config?.manualSearch
                    && !isEqual(currentSearchCriteria, appliedSearchCriteria)
            })
            return
        }

        checkIfFiltersChanged(set, get)
    },
    updateConditions: (
        conditions: Partial<SearchUIConditions>,
        options?: SearchUIConditionsUpdateOptions,
    ) => {
        set((draft) => {
            applyConditionsReducer(draft, conditions)

            if (options?.resetTemplate) {
                draft.template = null
                draft.templateBaseline = null
                draft.activeTemplateName = null
                draft.skipLastTemplateAutoApply = true
            }
        })
        if (conditions.dateRangeSpec) {
            normalizeRelativeDateRange(set, get)
        }
        postUpdate(set, get, options)
    },
    restoreClearCriteriaSnapshot: snapshot => {
        const restoredSnapshot = cloneDeep(snapshot)
        const {
            template,
            templateBaseline,
            hasUnappliedFilters,
            ...conditions
        } = restoredSnapshot

        set(draft => {
            Object.assign(draft, conditions)
            draft.template = template
            draft.templateBaseline = templateBaseline
            draft.activeTemplateName = template?.name ?? null
            ensureCustomerLevelDependenciesReducer(draft)
            normalizeRestrictedTransactionTypesReducer(draft)
        })
        syncCriterionAvailability(set, get)
        // With the rows the template brings back, for the skeleton of the next page load.
        void rememberLastSearchUITemplateName(
            get().defaults,
            get().settingsContextName,
            template?.name || null,
            get().criteria.length,
        )

        const currentSearchCriteria = extractSearchCriteriaFromState(get())
        const validationResult = syncValidation(set, get)

        if (validationResult.isValid && !hasUnappliedFilters) {
            get().onFiltersUpdate(currentSearchCriteria)
        }

        set(draft => {
            if (validationResult.isValid) {
                draft.prevSearchCriteria = currentSearchCriteria
            }
            if (validationResult.isValid && !hasUnappliedFilters) {
                draft.appliedSearchCriteria = currentSearchCriteria
            }
            draft.hasUnappliedFilters = validationResult.isValid
                ? hasUnappliedFilters
                : true
        })
    },
    clearCriteria: (options?: SearchUIUpdateOptions) => {
        void forgetLastSearchUITemplateName(get().defaults, get().settingsContextName)
        const pageDefaults = cloneDeep(get().pageDefaults)

        set((draft) => {
            resetToPageDefaultsReducer(draft, pageDefaults)
        })
        normalizeRelativeDateRange(set, get)
        postUpdate(set, get, options)
    },
    clearCriterion: (criterionType: CriterionTypeEnum) => {
        const pageDefaults = cloneDeep(get().pageDefaults)

        set((draft) => {
            resetCriterionToPageDefaultsReducer(draft, criterionType, pageDefaults)
        })
        if (CRITERION_CONDITION_KEYS[criterionType].includes('dateRangeSpec')) {
            normalizeRelativeDateRange(set, get)
        }
        postUpdate(set, get)
    },
    addCriterion: (criterionType: CriterionTypeEnum) => {
        set((draft) => {
            if (criterionType === CriterionTypeEnum.CUSTOMER_LEVEL) {
                CUSTOMER_LEVEL_DEPENDENCIES.forEach(dependency => addCriterionReducer(draft, dependency, true))
            }
            addCriterionReducer(draft, criterionType)
            refillTransactionSessionStatusesReducer(draft)
        })
        get().setJustAddedCriterion(criterionType)
        postUpdate(set, get)
    },
    removeCriterion: (criterionType: CriterionTypeEnum) => {
        set((draft) => {
            clearCriterionReducer(draft, criterionType)
            draft.criteria = draft.criteria.filter(criterion => criterion !== criterionType)
        })
        postUpdate(set, get)
    },
    createTemplate: (templateName: string) => {
        const template = getTemplate(templateName, get())
        get().defaults.saveSearchTemplate({
            contextName: get().settingsContextName,
            template: template,
            templateName: templateName,
        })
            .then(() => {
                void rememberLastSearchUITemplateName(
                    get().defaults,
                    get().settingsContextName,
                    template.name,
                    get().criteria.length,
                )

                set((draft) => {
                    draft.templates.push(template)
                    draft.template = template
                    draft.activeTemplateName = template.name
                })
                captureTemplateBaseline(set, get)
            })
            // .catch(raiseUIError)
            .catch(console.error)
    },
    updateTemplate: (templateName: string) => {
        const template = getTemplate(templateName, get())
        get().defaults.saveSearchTemplate({
            contextName: get().settingsContextName,
            template: template,
            templateName: templateName,
        })
            .then(() => {
                set((draft) => {
                    const index = draft.templates.findIndex(t => t.name === templateName)
                    if (index >= 0) {
                        draft.templates[index].searchConditions = template.searchConditions
                    } else {
                        // Saved under a name the list had lost, e.g. after a deletion elsewhere: the server has it now.
                        draft.templates.push(template)
                    }
                    draft.template = template
                    draft.activeTemplateName = template.name
                })
                captureTemplateBaseline(set, get)
                void rememberLastSearchUITemplateName(
                    get().defaults,
                    get().settingsContextName,
                    template.name,
                    get().criteria.length,
                )
            })
            // .catch(raiseUIError)
            .catch(console.error)
    },
    removeTemplate: (template: SearchUITemplate) => {
        get().defaults.deleteSearchTemplate({
            contextName: get().settingsContextName,
            templateName: template.name,
        })
            .then(() => {
                const {defaults, settingsContextName} = get()
                void Promise.resolve(readLastSearchUITemplateName(defaults, settingsContextName))
                    .then(({name: lastTemplateName}) => {
                        if (lastTemplateName === template.name) {
                            return forgetLastSearchUITemplateName(defaults, settingsContextName)
                        }
                        return undefined
                    })

                const wasActive = get().template?.name === template.name
                const pageDefaults = cloneDeep(get().pageDefaults)
                set((draft) => {
                    const index = draft.templates.findIndex(t => t.name === template.name)
                    if (index >= 0) {
                        draft.templates.splice(index, 1)
                    }
                    if (draft.template?.name === template.name) {
                        resetToPageDefaultsReducer(draft, pageDefaults)
                    }
                })
                if (wasActive) {
                    normalizeRelativeDateRange(set, get)
                }
                postUpdate(set, get)
            })
            // .catch(raiseUIError)
            .catch(console.error)
    },
    setDefaults: (defaults: SearchUIDefaults) => {
        const previous = get().defaults
        const keys = new Set<keyof SearchUIDefaults>([
            ...(Object.keys(previous) as (keyof SearchUIDefaults)[]),
            ...(Object.keys(defaults) as (keyof SearchUIDefaults)[]),
        ])
        if (Array.from(keys).every(key => Object.is(previous[key], defaults[key]))) {
            return
        }
        set((draft) => {
            draft.defaults = defaults
        })
    },
    reorderTemplates: (templateNames: string[]) => {
        const {defaults, settingsContextName, templates: previous} = get()
        const reorderSearchTemplates = defaults.reorderSearchTemplates
        if (!reorderSearchTemplates) {
            return Promise.reject(new Error('reorderSearchTemplates is not configured'))
        }

        const reordered = orderTemplatesByName(previous, templateNames)
        if (reordered.every((template, index) => template === previous[index])) {
            return Promise.resolve()
        }

        set((draft) => {
            draft.templates = reordered
        })
        const applied = get().templates

        return reorderSearchTemplates({
            contextName: settingsContextName,
            templateNames: reordered.map(template => template.name),
        }).catch((error: unknown) => {
            // A later reorder, load, create or delete owns the list now; keep its result.
            if (get().templates === applied) {
                set((draft) => {
                    draft.templates = previous
                })
            }
            throw error
        })
    },
    setTemplate: (template: SearchUITemplate, options?: SearchUIUpdateOptions) => {
        const defaults = getSearchUIInitialSearchCriteria(get().defaults)
        const conditions = { ...defaults, ...template.searchConditions }
        conditions.multigetCriteria = (conditions.multigetCriteria ?? []).map(normalizeMultigetCriterion)

        if (conditions.dateRangeSpec.dateRangeSpecType !== 'EXACTLY') {
            const timeSelectionEnabled = isDateRangeTimeSelectionEnabled(
                conditions.criteria,
                get().config,
            )
            conditions.dateRangeSpec = calculateNonExactDates(
                conditions.dateRangeSpec,
                getNonExactDateRangeTimeZone(get().config, timeSelectionEnabled),
            )
        }

        set((draft) => {
            Object.assign(draft, defaults)
            draft.template = template
            draft.activeTemplateName = template.name
            applyConditionsReducer(draft, conditions)
        })
        postUpdate(set, get, options)
        // With the rows the template shows, for the skeleton of the next page load.
        void rememberLastSearchUITemplateName(
            get().defaults,
            get().settingsContextName,
            template.name,
            get().criteria.length,
        )
        captureTemplateBaseline(set, get)
    },
    loadTemplates: (options) => {
        const settingsContextName = get().settingsContextName
        const defaults = get().defaults

        defaults.getSearchTemplates(settingsContextName)
            .then(templates => {
                if (get().settingsContextName !== settingsContextName) {
                    return
                }

                const normalizedTemplates = templates.map(normalizeSearchUITemplate)
                set((draft) => {
                    draft.templates = normalizedTemplates
                })

                if (get().restoredFromRetention) {
                    const activeTemplate = normalizedTemplates.find(t => t.name === get().activeTemplateName) ?? null
                    set((draft) => {
                        draft.template = activeTemplate
                        draft.activeTemplateName = activeTemplate?.name ?? null
                        if (activeTemplate === null) {
                            draft.templateBaseline = null
                        }
                    })
                    if (activeTemplate !== null && get().templateBaseline === null) {
                        captureTemplateBaseline(set, get)
                    }
                    return
                }

                if (options?.autoApplyLastTemplate === false || get().skipLastTemplateAutoApply) {
                    return
                }

                return Promise.resolve(readLastSearchUITemplateName(defaults, settingsContextName))
                    .then(({name: lastTemplateName, legacy}) => {
                        const lastTemplate = normalizedTemplates.find(t => t.name === lastTemplateName)
                        if (lastTemplate) {
                            // setTemplate remembers the name again, which also moves a browser-kept one to the host.
                            get().setTemplate(lastTemplate, { forceSearch: true })
                        } else if (lastTemplateName !== null) {
                            if (legacy) {
                                discardLegacyLastSearchUITemplateName(settingsContextName)
                            } else {
                                void forgetLastSearchUITemplateName(defaults, settingsContextName)
                            }
                        }
                    })
            })
            // .catch(raiseUIError)
            .catch(console.error)
    },
    setJustAddedCriterion: (criterionType: CriterionTypeEnum | null) => {
        set((draft) => {
            draft.justAddedCriterion = criterionType
        })
    },
    setMultigetCriterion: (criterion: MultigetCriterion) => {
        set((draft) => {
            const previousMerchantId = criterion.entityType === LinkedEntityTypeEnum.MERCHANT
                ? getConcreteCustomerLevelMerchantId(draft.multigetCriteria)
                : null
            const index = draft.multigetCriteria.findIndex(c => c.entityType === criterion.entityType)
            if (index >= 0) {
                draft.multigetCriteria[index] = criterion
            } else if (isLinkedEntityCriterionActive(draft.criteria, criterion.entityType)) {
                draft.multigetCriteria.push(criterion)
            } else {
                // The criterion went away meanwhile; an entry of its own would still reach the search.
                return
            }

            if (
                criterion.entityType === LinkedEntityTypeEnum.MERCHANT
                && previousMerchantId !== getConcreteCustomerLevelMerchantId(draft.multigetCriteria)
            ) {
                draft.customerLevel = null
            }
        })
        postUpdate(set, get)
    },
    set3DCriterion: (threeD: ThreeDCriterionEnum) => {
        set((draft) => {
            draft.threeD = threeD
        })
        postUpdate(set, get)
    },
    setStatusCriterion: (status: StatusCriterion) => {
        set((draft) => {
            draft.status = status
        })
        postUpdate(set, get)
    },
    setOtpStatusCriterion: (otpStatus: OtpStatusCriterion) => {
        set((draft) => {
            draft.otpStatus = otpStatus
        })
        postUpdate(set, get)
    },
    setExactCriterionSearchLabel: (searchLabel: ExactCriterionSearchLabelEnum) => {
        set((draft) => {
            draft.exactSearchLabel = searchLabel
        })
        postUpdate(set, get)
    },
    setExactCriterionSearchValue: (searchValue: string) => {
        set((draft) => {
            draft.exactSearchValue = searchValue
        })
        postUpdate(set, get)
    },
    setOrderSearchCriterionLabel: searchLabel => {
        const oldLabel = get().ordersSearchLabel
        set((draft) => {
            draft.ordersSearchLabel = searchLabel
        })

        // если выбран новый по типу search label, то сбрасываем значение
        if (OrdersSearchLabelsConfig[oldLabel].type !== OrdersSearchLabelsConfig[searchLabel].type) {
            set((draft) => {
                draft.ordersSearchValue = ''
            })
        }
        postUpdate(set, get)
    },
    setOrderSearchCriterionValue: searchValue => {
        set((draft) => {
            draft.ordersSearchValue = searchValue
        })
        postUpdate(set, get)
    },
    setCustomerLevelCriterion: customerLevel => {
        set((draft) => {
            draft.customerLevel = getConcreteCustomerLevelMerchantId(draft.multigetCriteria) === null
                ? null
                : customerLevel
        })
        postUpdate(set, get)
    },
    setCurrenciesCriterion: (currencies: AbstractEntityAllableCollection) => {
        set((draft) => {
            if (!isEqual(draft.currencies, currencies)) {
                draft.customerLevel = null
            }
            draft.currencies = currencies
        })
        postUpdate(set, get)
    },
    setCountriesCriterion: (countries: CountryAllableCollection) => {
        set((draft) => {
            draft.countries = countries
        })
        postUpdate(set, get)
    },
    setDateRangeCriterionOrderDateType: orderDateType => {
        set((draft) => {
            draft.orderDateType = orderDateType
        })
        postUpdate(set, get)
    },
    setDateRangeCriterion: (dateRangeSpec: DateRangeSpec) => {
        const prevDateRangeSpec = get().dateRangeSpec
        const prevDateRangeSpecType = prevDateRangeSpec.dateRangeSpecType
        const timeSelectionEnabled = isDateRangeTimeSelectionEnabled(
            get().criteria,
            get().config,
        )

        const switchingToExact =
            dateRangeSpec.dateRangeSpecType === 'EXACTLY'
            && prevDateRangeSpecType !== 'EXACTLY'
            && prevDateRangeSpec.dateFrom === dateRangeSpec.dateFrom
            && prevDateRangeSpec.dateTo === dateRangeSpec.dateTo

        let spec = dateRangeSpec

        if (switchingToExact) {
            // The dates the other mode leaves behind are no exact range: their end is the midnight after
            // the last day, and a range of days would take it for one more day. An exact range starts
            // from today, as the Wicket field does.
            const now = dayjs()
            if (timeSelectionEnabled) {
                spec = {
                    ...spec,
                    dateFrom: now.startOf('day').toDate(),
                    dateTo: now.toDate(),
                }
            } else {
                // Without time the range holds days, the last one included: today as the calendar stores it.
                const dateOnlyTimeZone = getConfiguredDateOnlyTimeZone(get().config)
                spec = {
                    ...spec,
                    dateFrom: createDateOnlyPickerDate(now, dateOnlyTimeZone),
                    dateTo: createDateOnlyPickerDate(now, dateOnlyTimeZone),
                }
            }
        } else if (dateRangeSpec.dateRangeSpecType !== 'EXACTLY') {
            spec = calculateNonExactDates(
                dateRangeSpec,
                getNonExactDateRangeTimeZone(get().config, timeSelectionEnabled),
            )
        }

        set((draft) => {
            draft.dateRangeSpec = spec
        })
        postUpdate(set, get)
    },
    setProjectCurrencyCriterionCurrency: (currency: AbstractEntity) => {
        set((draft) => {
            draft.projectCurrency.currency = currency
        })
        postUpdate(set, get)
    },
    setProjectCurrencyCriterionConvertFlag: (convertToUserCurrency: boolean) => {
        set((draft) => {
            draft.projectCurrency.convertToUserCurrency = convertToUserCurrency
        })
        postUpdate(set, get)
    },
    setCardTypesCriterion: (cardTypes: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.cardTypes = cardTypes
        })
        postUpdate(set, get)
    },
    setTransactionTypesCriterion: (transactionTypes: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.transactionTypes = transactionTypes
            normalizeRestrictedTransactionTypesReducer(draft)
        })
        postUpdate(set, get)
    },
    setTransactionStatusesCriterion: (transactionStatuses: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.transactionStatuses = transactionStatuses
        })
        postUpdate(set, get)
    },
    setTransactionSessionStatusGroupCriterion: (transactionSessionStatusGroup: TransactionSessionGroup) => {
        set((draft) => {
            draft.transactionSessionStatusGroup = transactionSessionStatusGroup
        })
        postUpdate(set, get)
    },
    setTransactionSessionStatusesCriterion: (transactionSessionStatuses: TransactionSessionStatus[]) => {
        set((draft) => {
            draft.transactionSessionStatuses = transactionSessionStatuses
        })
        postUpdate(set, get)
    },
    setGroupingCriterionDateType: (dateType: GroupingDateType) => {
        set((draft) => {
            draft.grouping.dateType = dateType
        })
        postUpdate(set, get)
    },
    setGroupingCriterionGroups: (available: GroupingType[], selected: GroupingType[]) => {
        set((draft) => {
            draft.grouping.availableGroupingTypes = available
            draft.grouping.selectedGroupingTypes = selected
        })
        postUpdate(set, get)
    },
    setRecurrenceTypesCriterion: (recurrenceTypes: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.recurrenceTypes = recurrenceTypes
        })
        postUpdate(set, get)
    },
    setRecurrenceStatusesCriterion: (recurrenceStatuses: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.recurrenceStatuses = recurrenceStatuses
        })
        postUpdate(set, get)
    },
    setMfoConfigurationTypesCriterion: (mfoConfigurationTypes: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.mfoConfigurationTypes = mfoConfigurationTypes
        })
        postUpdate(set, get)
    },
    setMarkerTypesCriterion: (markerTypes: AbstractEntityAllableCollection) => {
        set((draft) => {
            draft.markerTypes = markerTypes
        })
        postUpdate(set, get)
    },
    setMarkerStatusCriterion: (status: MarkerStatusCriterion) => {
        set((draft) => {
            draft.markerStatus = status
        })
        postUpdate(set, get)
    },
    setProcessorLogEntryType: entryType => {
        set((draft) => {
            draft.processorLogEntryType = entryType
        })
        postUpdate(set, get)
    },
    setErrorCodeCriterion: errorCode => {
        set(draft => {
            draft.errorCode = errorCode
        })
        postUpdate(set, get)
    },
    setTransactionReportScopeCriterion: scope => {
        set(draft => {
            draft.scope = scope
        })
        postUpdate(set, get)
    },
    setTransactionIdsCriterion: transactionIds => {
        set(draft => {
            draft.transactionIds = transactionIds
        })
        postUpdate(set, get)
    },
    setTransactionDateTypeCriterion: datesType => {
        set(draft => {
            draft.datesType = datesType
        })
        postUpdate(set, get)
    },
    setTransactionRecurrentFilterCriterion: recurrentFilter => {
        set(draft => {
            draft.recurrentFilter = recurrentFilter
        })
        postUpdate(set, get)
    },
    setTimeZoneCriterion: timeZoneOffsetHours => {
        set(draft => {
            draft.timeZoneOffsetHours = timeZoneOffsetHours
        })
        postUpdate(set, get)
    },
    setCsvCharsetCriterion: csvCharset => {
        set(draft => {
            draft.csvCharset = csvCharset
        })
        postUpdate(set, get)
    },
    triggerSearch: () => {
        normalizeRelativeDateRange(set, get)
        const validationResult = syncValidation(set, get)
        if (!validationResult.isValid) {
            set(draft => {
                draft.hasUnappliedFilters = true
            })
            return
        }

        const currentSearchCriteria = extractSearchCriteriaFromState(get())
        get().onFiltersUpdate(currentSearchCriteria)
        set((draft) => {
            draft.prevSearchCriteria = currentSearchCriteria
            draft.appliedSearchCriteria = currentSearchCriteria
            draft.hasUnappliedFilters = false
        })
    },
})

const addInitialMultigetCriterionReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    criterionType: CriterionTypeEnum,
): void => {
    switch (criterionType) {
        case CriterionTypeEnum.ENDPOINT:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.ENDPOINT))
            break
        case CriterionTypeEnum.PROJECT:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.PROJECT))
            break
        case CriterionTypeEnum.COMPANY:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.COMPANY))
            break
        case CriterionTypeEnum.GATE:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.GATE))
            break
        case CriterionTypeEnum.DEALER:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.DEALER))
            break
        case CriterionTypeEnum.MANAGER:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.MANAGER))
            break
        case CriterionTypeEnum.MERCHANT:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.MERCHANT))
            break
        case CriterionTypeEnum.PROCESSOR:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.PROCESSOR))
            break
        case CriterionTypeEnum.RESELLER:
            draft.multigetCriteria.push(getInitialMultigetCriterion(LinkedEntityTypeEnum.RESELLER))
            break
        case CriterionTypeEnum.CUSTOMER_LEVEL:
        case CriterionTypeEnum.CURRENCY:
        case CriterionTypeEnum.EXACT:
        case CriterionTypeEnum.ORDERS_SEARCH:
        case CriterionTypeEnum.STATUS:
        case CriterionTypeEnum.OTP_STATUS:
        case CriterionTypeEnum.THREE_D:
        case CriterionTypeEnum.DATE_RANGE:
        case CriterionTypeEnum.DATE_RANGE_ORDERS:
        case CriterionTypeEnum.PROJECT_CURRENCY:
        case CriterionTypeEnum.CARD_TYPES:
        case CriterionTypeEnum.TRANSACTION_TYPES:
        case CriterionTypeEnum.TRANSACTION_STATUS:
        case CriterionTypeEnum.TRANSACTION_SESSION_STATUS:
        case CriterionTypeEnum.GROUPING:
        case CriterionTypeEnum.RECURRENCE_TYPE:
        case CriterionTypeEnum.RECURRENCE_STATUS:
        case CriterionTypeEnum.MFO_CONFIGURATION_TYPE:
        case CriterionTypeEnum.MARKER_TYPE:
        case CriterionTypeEnum.MARKER_STATUS:
        case CriterionTypeEnum.PROCESSOR_LOG_ENTRY_TYPE:
        case CriterionTypeEnum.ERROR_CODE:
        case CriterionTypeEnum.COUNTRIES:
        case CriterionTypeEnum.TRANSACTION_REPORT_SCOPE:
        case CriterionTypeEnum.TRANSACTION_DATE_TYPE:
        case CriterionTypeEnum.TRANSACTION_RECURRENT_FILTER:
        case CriterionTypeEnum.TIME_ZONE:
        case CriterionTypeEnum.CSV_CHARSET:
            // not multiget, so do nothing
            break
        default:
            exhaustiveCheck(criterionType)
    }
}

const clearCriterionReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    criterionType: CriterionTypeEnum,
): void => {
    switch (criterionType) {
        case CriterionTypeEnum.STATUS:
            draft.status = getSearchUIInitialSearchCriteria(draft.defaults).status
            break
        case CriterionTypeEnum.OTP_STATUS:
            draft.otpStatus = getSearchUIInitialSearchCriteria(draft.defaults).otpStatus
            break
        case CriterionTypeEnum.THREE_D:
            draft.threeD = getSearchUIInitialSearchCriteria(draft.defaults).threeD
            break
        case CriterionTypeEnum.EXACT:
            draft.exactSearchLabel = draft.exactSearchLabels[0]
            draft.exactSearchValue = getSearchUIInitialSearchCriteria(draft.defaults).exactSearchValue
            break
        case CriterionTypeEnum.ORDERS_SEARCH:
            draft.ordersSearchLabel = 'merchant_invoice_id'
            draft.ordersSearchValue = ''
            break
        case CriterionTypeEnum.CUSTOMER_LEVEL:
            draft.customerLevel = null
            break
        case CriterionTypeEnum.CURRENCY:
            draft.currencies = searchUIInitialAllableCollection
            draft.customerLevel = null
            break
        case CriterionTypeEnum.COUNTRIES:
            draft.countries = searchUICountriesInitialAllableCollection
            break
        case CriterionTypeEnum.DATE_RANGE_ORDERS:
            draft.orderDateType = 'SESSION_STATUS_CHANGED'
            draft.dateRangeSpec = getSearchUIInitialSearchCriteria(draft.defaults).dateRangeSpec
            break
        case CriterionTypeEnum.DATE_RANGE:
            draft.dateRangeSpec = getSearchUIInitialSearchCriteria(draft.defaults).dateRangeSpec
            break
        case CriterionTypeEnum.PROJECT:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.PROJECT)
            break
        case CriterionTypeEnum.ENDPOINT:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.ENDPOINT)
            break
        case CriterionTypeEnum.GATE:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.GATE)
            break
        case CriterionTypeEnum.PROCESSOR:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.PROCESSOR)
            break
        case CriterionTypeEnum.COMPANY:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.COMPANY)
            break
        case CriterionTypeEnum.MANAGER:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.MANAGER)
            break
        case CriterionTypeEnum.MERCHANT:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.MERCHANT)
            draft.customerLevel = null
            break
        case CriterionTypeEnum.RESELLER:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.RESELLER)
            break
        case CriterionTypeEnum.DEALER:
            removeMultigetCriterionReducer(draft, LinkedEntityTypeEnum.DEALER)
            break
        case CriterionTypeEnum.PROJECT_CURRENCY:
            draft.projectCurrency = getSearchUIInitialProjectCurrency(draft.defaults)
            break
        case CriterionTypeEnum.CARD_TYPES:
            draft.cardTypes = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.TRANSACTION_TYPES:
            draft.transactionTypes = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.TRANSACTION_STATUS:
            draft.transactionStatuses = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.TRANSACTION_SESSION_STATUS: {
            draft.transactionSessionStatusGroup = 'APPROVED'
            const statuses = draft.prefetchedData.transactionSessionStatuses?.get('APPROVED') ?? []
            draft.transactionSessionStatuses = [...statuses]
            break
        }
        case CriterionTypeEnum.GROUPING:
            draft.grouping = getSearchUIInitialGrouping(draft.defaults)
            break
        case CriterionTypeEnum.RECURRENCE_TYPE:
            draft.recurrenceTypes = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.RECURRENCE_STATUS:
            draft.recurrenceStatuses = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.MFO_CONFIGURATION_TYPE:
            draft.mfoConfigurationTypes = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.MARKER_TYPE:
            draft.markerTypes = searchUIInitialAllableCollection
            break
        case CriterionTypeEnum.MARKER_STATUS:
            draft.markerStatus = getSearchUIInitialSearchCriteria(draft.defaults).markerStatus
            break
        case CriterionTypeEnum.PROCESSOR_LOG_ENTRY_TYPE:
            draft.processorLogEntryType = getSearchUIInitialSearchCriteria(draft.defaults).processorLogEntryType
            break
        case CriterionTypeEnum.ERROR_CODE:
            draft.errorCode = getSearchUIInitialSearchCriteria(draft.defaults).errorCode
            break
        case CriterionTypeEnum.TRANSACTION_REPORT_SCOPE:
            draft.scope = getSearchUIInitialSearchCriteria(draft.defaults).scope
            draft.transactionIds = getSearchUIInitialSearchCriteria(draft.defaults).transactionIds
            break
        case CriterionTypeEnum.TRANSACTION_DATE_TYPE:
            draft.datesType = getSearchUIInitialSearchCriteria(draft.defaults).datesType
            break
        case CriterionTypeEnum.TRANSACTION_RECURRENT_FILTER:
            draft.recurrentFilter = getSearchUIInitialSearchCriteria(draft.defaults).recurrentFilter
            break
        case CriterionTypeEnum.TIME_ZONE:
            draft.timeZoneOffsetHours = getSearchUIInitialSearchCriteria(draft.defaults).timeZoneOffsetHours
            break
        case CriterionTypeEnum.CSV_CHARSET:
            draft.csvCharset = getSearchUIInitialSearchCriteria(draft.defaults).csvCharset
            break
        default:
            exhaustiveCheck(criterionType)
            throw new Error('Unknown criterion type: ' + criterionType)
    }
}

/**
 * The conditions the row of a criterion holds. A linked entity criterion holds none here: its selection
 * is an entry of `multigetCriteria`.
 */
const CRITERION_CONDITION_KEYS: Readonly<Record<CriterionTypeEnum, readonly (keyof SearchUIConditions)[]>> = {
    [CriterionTypeEnum.STATUS]: ['status'],
    [CriterionTypeEnum.OTP_STATUS]: ['otpStatus'],
    [CriterionTypeEnum.THREE_D]: ['threeD'],
    [CriterionTypeEnum.EXACT]: ['exactSearchLabel', 'exactSearchValue'],
    [CriterionTypeEnum.ORDERS_SEARCH]: ['ordersSearchLabel', 'ordersSearchValue'],
    [CriterionTypeEnum.CUSTOMER_LEVEL]: ['customerLevel'],
    [CriterionTypeEnum.CURRENCY]: ['currencies'],
    [CriterionTypeEnum.COUNTRIES]: ['countries'],
    [CriterionTypeEnum.DATE_RANGE_ORDERS]: ['orderDateType', 'dateRangeSpec'],
    [CriterionTypeEnum.DATE_RANGE]: ['dateRangeSpec'],
    [CriterionTypeEnum.PROJECT]: [],
    [CriterionTypeEnum.ENDPOINT]: [],
    [CriterionTypeEnum.GATE]: [],
    [CriterionTypeEnum.PROCESSOR]: [],
    [CriterionTypeEnum.COMPANY]: [],
    [CriterionTypeEnum.MANAGER]: [],
    [CriterionTypeEnum.MERCHANT]: [],
    [CriterionTypeEnum.RESELLER]: [],
    [CriterionTypeEnum.DEALER]: [],
    [CriterionTypeEnum.PROJECT_CURRENCY]: ['projectCurrency'],
    [CriterionTypeEnum.CARD_TYPES]: ['cardTypes'],
    [CriterionTypeEnum.TRANSACTION_TYPES]: ['transactionTypes'],
    [CriterionTypeEnum.TRANSACTION_STATUS]: ['transactionStatuses'],
    [CriterionTypeEnum.TRANSACTION_SESSION_STATUS]: ['transactionSessionStatusGroup', 'transactionSessionStatuses'],
    [CriterionTypeEnum.GROUPING]: ['grouping'],
    [CriterionTypeEnum.RECURRENCE_TYPE]: ['recurrenceTypes'],
    [CriterionTypeEnum.RECURRENCE_STATUS]: ['recurrenceStatuses'],
    [CriterionTypeEnum.MFO_CONFIGURATION_TYPE]: ['mfoConfigurationTypes'],
    [CriterionTypeEnum.MARKER_TYPE]: ['markerTypes'],
    [CriterionTypeEnum.MARKER_STATUS]: ['markerStatus'],
    [CriterionTypeEnum.PROCESSOR_LOG_ENTRY_TYPE]: ['processorLogEntryType'],
    [CriterionTypeEnum.ERROR_CODE]: ['errorCode'],
    [CriterionTypeEnum.TRANSACTION_REPORT_SCOPE]: ['scope', 'transactionIds'],
    [CriterionTypeEnum.TRANSACTION_DATE_TYPE]: ['datesType'],
    [CriterionTypeEnum.TRANSACTION_RECURRENT_FILTER]: ['recurrentFilter'],
    [CriterionTypeEnum.TIME_ZONE]: ['timeZoneOffsetHours'],
    [CriterionTypeEnum.CSV_CHARSET]: ['csvCharset'],
}

/**
 * The eraser of a row: the criterion goes back to what the page started it with (its
 * `initialSearchConditions`), and to the library's empty value where the page gave none, as Default and
 * Clear all do for every row at once. Removing a criterion clears it the plain way instead: a removed
 * filter is no filter.
 */
const resetCriterionToPageDefaultsReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    criterionType: CriterionTypeEnum,
    pageDefaults: Partial<SearchUIConditions>,
): void => {
    clearCriterionReducer(draft, criterionType)
    addInitialMultigetCriterionReducer(draft, criterionType)

    const startingConditions: SearchUIConditions = {
        ...getSearchUIInitialSearchCriteria(draft.defaults),
        exactSearchLabel: draft.exactSearchLabels[0],
        ...pageDefaults,
    }
    Object.assign(draft, pick(startingConditions, CRITERION_CONDITION_KEYS[criterionType]))

    const entityType = getLinkedEntityTypeByCriterion(criterionType)
    const pageSelection = entityType === null
        ? undefined
        : pageDefaults.multigetCriteria?.find(multigetCriterion => multigetCriterion.entityType === entityType)
    if (entityType !== null && pageSelection !== undefined) {
        removeMultigetCriterionReducer(draft, entityType)
        draft.multigetCriteria.push(normalizeMultigetCriterion(pageSelection))
    }

    normalizeRestrictedTransactionTypesReducer(draft)
    refillTransactionSessionStatusesReducer(draft)
}

const removeMultigetCriterionReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    entityType: LinkedEntityTypeEnum,
): void => {
    const index = draft.multigetCriteria.findIndex(c => c.entityType === entityType)
    if (index >= 0) {
        draft.multigetCriteria.splice(index, 1)
    }
}

const extractStatus = (status: StatusCriterion): Status | null => {
    if (status === 'ENABLED') {
        return 'E'
    }
    if (status === 'DISABLED') {
        return 'D'
    }
    return null
}

const extractOtpStatus = (otpStatus: OtpStatusCriterion): OtpStatusSearchValue | null => {
    if (otpStatus === 'ANY') {
        return null
    }
    return otpStatus
}

const extractMarkerStatus = (status: MarkerStatusCriterion): MarkerStatusCriterion | null => {
    if (status === 'any') {
        return null
    }
    return status
}

const extractProcessorLogEntryType = (type: AbstractEntity | null): string | null => {
    if (type === null || !type.id || type.displayName === '') {
        return null
    }
    return type.displayName
}

const extractErrorCode = (code: AutoCompleteChoice | null): number | null => {
    if (code === null || code.choiceId === undefined || code.choiceId === null) {
        return null
    }
    return code.choiceId
}

const extract3D = (threeD: ThreeDCriterionEnum): boolean | null => {
    if (threeD === ThreeDCriterionEnum.YES) {
        return true
    }
    if (threeD === ThreeDCriterionEnum.NO) {
        return false
    }
    return null
}

const extractExactSearchLabel = (label: ExactCriterionSearchLabelEnum | undefined): string | null => {
    if (label === ExactCriterionSearchLabelEnum.ALL || label === undefined) {
        return null
    }
    return label
}

const extractEntitiesIds = (allable: AllableCollection<{ id: number }>): number[] => {
    if (allable.all) {
        return []
    }

    if (!allable.entities) {
        console.warn('This is weird that allable.entities is undefined')
        return []
    }

    return allable.entities.map(c => c.id)
}

const extractTransactionTypeIds = (state: SearchUIFiltersState): number[] => {
    const allowedTransactionTypes = state.prefetchedData.allowedTransactionTypes
    if (allowedTransactionTypes === undefined) {
        return extractEntitiesIds(state.transactionTypes)
    }

    if (!state.criteria.includes(CriterionTypeEnum.TRANSACTION_TYPES)) {
        return []
    }

    return extractRestrictedEntityIds(state.transactionTypes, allowedTransactionTypes)
}

const extractGroupTypes = (grouping: Grouping): GroupingType[] => {
    const groups = [...grouping.selectedGroupingTypes]

    const dateGroupIndex = groups.indexOf('DATE')
    if (~dateGroupIndex) {
        groups[dateGroupIndex] = grouping.dateType
    }

    return groups
}

const isDateRangeTimeSelectionEnabled = (
    criteria: CriterionTypeEnum[],
    config: SearchUIFiltersState['config'],
): boolean => {
    return criteria.includes(CriterionTypeEnum.DATE_RANGE_ORDERS)
        || !!config?.dateRange?.enableTimeSelection
}

const getConfiguredDateOnlyTimeZone = (config: SearchUIFiltersState['config']): string | null => {
    return resolveDateOnlyTimeZone(config?.dateRange?.dateOnlyTimeZone)
}

const getNonExactDateRangeTimeZone = (
    config: SearchUIFiltersState['config'],
    timeSelectionEnabled: boolean,
): string | null => {
    if (timeSelectionEnabled) {
        return SEARCH_UI_NON_EXACT_DEFAULT_TIME_ZONE
    }

    if (config?.dateRange?.dateOnlyTimeZone !== undefined) {
        return getConfiguredDateOnlyTimeZone(config)
    }

    return SEARCH_UI_NON_EXACT_DEFAULT_TIME_ZONE
}

const extractDateFrom = (
    dateRangeSpec: DateRangeSpec,
    useTime: boolean,
    dateOnlyTimeZone: string | null,
    nonExactTimeZone: string | null,
): Date | null => {
    if (dateRangeSpec.dateRangeSpecType === 'DATE_INDEPENDENT') {
        return getDateIndependentBound('from', nonExactTimeZone)
    }

    if (dateRangeSpec.dateRangeSpecType === 'EXACTLY') {
        if (dateRangeSpec.dateFrom === null) {
            // An empty start searches from the beginning, as DATE_INDEPENDENT does.
            return getDateIndependentBound('from', useTime ? null : dateOnlyTimeZone)
        }

        if (!useTime && isValidSearchUIDate(dateRangeSpec.dateFrom)) {
            return createDateOnlySearchDate(dateRangeSpec.dateFrom, dateOnlyTimeZone)
        }
    }

    return dateRangeSpec.dateFrom
}

const extractDateTo = (
    dateRangeSpec: DateRangeSpec,
    useTime: boolean,
    dateOnlyTimeZone: string | null,
    nonExactTimeZone: string | null,
): Date | null => {
    if (dateRangeSpec.dateRangeSpecType === 'DATE_INDEPENDENT') {
        return getDateIndependentBound('to', nonExactTimeZone)
    }

    if (dateRangeSpec.dateRangeSpecType === 'EXACTLY') {
        if (dateRangeSpec.dateTo === null) {
            // An empty end searches to the end of time, as DATE_INDEPENDENT does.
            return getDateIndependentBound('to', useTime ? null : dateOnlyTimeZone)
        }

        if (!useTime && isValidSearchUIDate(dateRangeSpec.dateTo)) {
            return createDateOnlySearchEndExclusiveDate(dateRangeSpec.dateTo, dateOnlyTimeZone)
        }
    }

    return dateRangeSpec.dateTo
}

const extractTransactionSessionStatuses = (
    criteria: CriterionTypeEnum[],
    statuses: TransactionSessionStatus[],
): string | null => {
    if (!criteria.includes(CriterionTypeEnum.TRANSACTION_SESSION_STATUS))
        return null
    const selectedStatuses = statuses
        .filter(status => status.selected)
        .map(status => status.displayName)

    return selectedStatuses.length ? selectedStatuses.join(',') : null
}

const copyTransactionSessionStatuses = (
    statuses: TransactionSessionStatus[],
): TransactionSessionStatus[] => {
    return statuses.map(status => ({ ...status }))
}

const createTransactionSessionStatusesPrefetchedMap = (
    source: TransactionSessionStatuses,
): SearchUIPrefetchedTransactionSessionStatuses => {
    return new Map(
        Object.entries(source).map(([group, statuses]) => [
            group as TransactionSessionGroup,
            copyTransactionSessionStatuses(statuses),
        ]),
    )
}

function ensureTransactionSessionStatusesPrefetched(
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
): void {
    const state = get()

    if (!state.criteria.includes(CriterionTypeEnum.TRANSACTION_SESSION_STATUS)) {
        return
    }

    const { prefetchedData, prefetchedDataLoading, prefetchedDataMeta } = state

    const prefetchedMap = prefetchedData.transactionSessionStatuses
    if (prefetchedMap) {
        if (prefetchedDataMeta.transactionSessionStatusesPrefilled) {
            return
        }

        const currentGroup = state.transactionSessionStatusGroup
        const prefetched = prefetchedMap.get(currentGroup) ?? []
        const templatePristine = isSearchUITemplatePristine(state)
        let statusesUpdated = false

        set(draft => {
            if (!draft.prefetchedDataMeta.transactionSessionStatusesPrefilled) {
                if (draft.transactionSessionStatuses.length === 0) {
                    draft.transactionSessionStatuses = copyTransactionSessionStatuses(prefetched)
                    statusesUpdated = true
                }
                draft.prefetchedDataMeta.transactionSessionStatusesPrefilled = true
            }
        })

        if (statusesUpdated) {
            refreshPristineTemplateBaseline(set, get, templatePristine)
            checkIfFiltersChanged(set, get)
        }
        return
    }

    if (prefetchedDataLoading.transactionSessionStatuses) {
        return
    }

    set(draft => {
        draft.prefetchedDataLoading.transactionSessionStatuses = true
    })

    state.defaults.getTransactionSessionStatuses()
        .then(statusesMap => {
            const templatePristine = isSearchUITemplatePristine(get())
            let statusesUpdated = false

            const statuses = createTransactionSessionStatusesPrefetchedMap(statusesMap)

            set(draft => {
                draft.prefetchedData.transactionSessionStatuses = statuses
                draft.prefetchedDataLoading.transactionSessionStatuses = false

                if (!draft.prefetchedDataMeta.transactionSessionStatusesPrefilled) {
                    if (draft.transactionSessionStatuses.length === 0) {
                        const currentGroup = draft.transactionSessionStatusGroup
                        const prefetched = statuses.get(currentGroup) ?? []
                        draft.transactionSessionStatuses = copyTransactionSessionStatuses(prefetched)
                        statusesUpdated = true
                    }
                    draft.prefetchedDataMeta.transactionSessionStatusesPrefilled = true
                }
            })

            if (statusesUpdated) {
                refreshPristineTemplateBaseline(set, get, templatePristine)
                checkIfFiltersChanged(set, get)
            }
        })
        .catch(error => {
            console.error(error)
            set(draft => {
                draft.prefetchedDataLoading.transactionSessionStatuses = false
            })
        })
}

const postUpdate = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
    options?: SearchUIUpdateOptions,
) => {
    syncCriterionAvailability(set, get)
    ensureTransactionSessionStatusesPrefetched(set, get)
    checkIfFiltersChanged(set, get, options)
}

const normalizeRetainedDateRange = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
): void => {
    if (!get().restoredFromRetention || get().dateRangeSpec.dateRangeSpecType === 'EXACTLY') {
        return
    }

    normalizeCalculatedDateRange(set, get)
}

const normalizeRelativeDateRange = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
): void => {
    const state = get()
    if (
        state.dateRangeSpec.dateRangeSpecType === 'EXACTLY'
        || state.dateRangeSpec.dateRangeSpecType === 'DATE_INDEPENDENT'
    ) {
        return
    }

    normalizeCalculatedDateRange(set, get)
}

const normalizeCalculatedDateRange = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
): void => {
    const state = get()
    const timeSelectionEnabled = isDateRangeTimeSelectionEnabled(state.criteria, state.config)
    const normalizedDateRange = calculateNonExactDates(
        state.dateRangeSpec,
        getNonExactDateRangeTimeZone(state.config, timeSelectionEnabled),
    )

    if (isEqual(state.dateRangeSpec, normalizedDateRange)) {
        return
    }

    set(draft => {
        draft.dateRangeSpec = normalizedDateRange
    })
}

const syncCriterionAvailability = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
) => {
    const criteriaWithRules = getCriteriaWithAvailabilityRules(get().config)
    if (!criteriaWithRules.length) {
        return
    }

    set(draft => {
        const maxPasses = criteriaWithRules.length + 1

        for (let pass = 0; pass < maxPasses; pass++) {
            let changed = false

            criteriaWithRules.forEach(criterion => {
                if (isCriterionAvailable(criterion, draft, draft.config)) {
                    if (
                        draft.predefinedCriteria.includes(criterion)
                        && !draft.criteria.includes(criterion)
                    ) {
                        restorePredefinedCriterionReducer(draft, criterion)
                        changed = true
                    }
                    return
                }

                clearCriterionReducer(draft, criterion)
                if (draft.criteria.includes(criterion)) {
                    draft.criteria = draft.criteria.filter(activeCriterion => activeCriterion !== criterion)
                    changed = true
                }
            })

            if (!changed) {
                return
            }
        }
    })
}

const restorePredefinedCriterionReducer = (
    draft: WritableDraft<SearchUIFiltersStore>,
    criterion: CriterionTypeEnum,
): void => {
    addInitialMultigetCriterionReducer(draft, criterion)

    const activePredefinedCriteria = draft.predefinedCriteria.filter(predefinedCriterion => (
        predefinedCriterion === criterion || draft.criteria.includes(predefinedCriterion)
    ))
    const activeCustomCriteria = draft.criteria.filter(activeCriterion => (
        !draft.predefinedCriteria.includes(activeCriterion)
    ))

    draft.criteria = Array.from(new Set([
        ...activePredefinedCriteria,
        ...activeCustomCriteria,
    ]))
}

const checkIfFiltersChanged = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
    options?: SearchUIUpdateOptions,
) => {
    const currentSearchCriteria = extractSearchCriteriaFromState(get())
    const validationResult = syncValidation(set, get)

    if (!validationResult.isValid) {
        if (!get().hasUnappliedFilters) {
            set(draft => {
                draft.hasUnappliedFilters = true
            })
        }
        return
    }

    if (!isEqual(get().prevSearchCriteria, currentSearchCriteria)) {
        const isManualSearch = get().config?.manualSearch
        const isInitialLoad = get().prevSearchCriteria === null
        const shouldForceSearch = options?.forceSearch === true

        if (isManualSearch && !isInitialLoad && !shouldForceSearch) {
            set((draft) => {
                draft.prevSearchCriteria = currentSearchCriteria
                draft.hasUnappliedFilters = true
            })
        } else {
            get().onFiltersUpdate(currentSearchCriteria)
            set((draft) => {
                draft.prevSearchCriteria = currentSearchCriteria
                draft.appliedSearchCriteria = currentSearchCriteria
                draft.hasUnappliedFilters = false
            })
        }
    } else if (
        get().hasUnappliedFilters
        && isEqual(get().appliedSearchCriteria, currentSearchCriteria)
    ) {
        set(draft => {
            draft.hasUnappliedFilters = false
        })
    }
}

const syncValidation = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
    forceCallback = false,
): SearchUIValidationResult => {
    const validationResult = validateSearchUIFiltersState(get())
    const validationChanged = !isEqual(get().validationResult, validationResult)

    if (validationChanged) {
        set(draft => {
            draft.validationResult = validationResult
        })
    }

    if (validationChanged || forceCallback) {
        get().onValidationChange(validationResult)
    }

    return validationResult
}

const extractSearchCriteriaFromState = (state: SearchUIFiltersState): SearchCriteria => {
    const timeSelectionEnabled = isDateRangeTimeSelectionEnabled(state.criteria, state.config)
    const dateOnlyTimeZone = getConfiguredDateOnlyTimeZone(state.config)
    const nonExactTimeZone = getNonExactDateRangeTimeZone(state.config, timeSelectionEnabled)
    const customerLevelDependenciesSatisfied = state.criteria.includes(CriterionTypeEnum.CUSTOMER_LEVEL)
        && state.criteria.includes(CriterionTypeEnum.MERCHANT)
        && state.criteria.includes(CriterionTypeEnum.CURRENCY)
        && getConcreteCustomerLevelMerchantId(state.multigetCriteria) !== null

    return {
        initialized: true,
        exactSearchLabel: extractExactSearchLabel(state.exactSearchLabel),
        exactSearchValue: state.exactSearchValue,
        ordersSearchLabel: state.ordersSearchLabel,
        ordersSearchValue: state.ordersSearchValue,
        customerLevelId: customerLevelDependenciesSatisfied
            ? state.customerLevel?.id ?? null
            : null,
        status: extractStatus(state.status),
        otpStatus: extractOtpStatus(state.otpStatus),
        threeD: extract3D(state.threeD),
        currencies: extractEntitiesIds(state.currencies),
        countries: extractEntitiesIds(state.countries),
        dateFrom: extractDateFrom(state.dateRangeSpec, timeSelectionEnabled, dateOnlyTimeZone, nonExactTimeZone),
        dateTo: extractDateTo(state.dateRangeSpec, timeSelectionEnabled, dateOnlyTimeZone, nonExactTimeZone),
        orderDateType: state.orderDateType,
        cardTypes: extractEntitiesIds(state.cardTypes),
        transactionTypes: extractTransactionTypeIds(state),
        transactionStatuses: extractEntitiesIds(state.transactionStatuses),
        transactionSessionStatuses: extractTransactionSessionStatuses(state.criteria, state.transactionSessionStatuses),
        projectCurrencyId: state.projectCurrency.currency.id,
        projectCurrencyConvert: state.projectCurrency.convertToUserCurrency,
        groupTypes: extractGroupTypes(state.grouping),
        // Only what the user sees: a selection without its criterion never reaches the search.
        multigetCriteria: state.multigetCriteria.filter(selection => (
            isLinkedEntityCriterionActive(state.criteria, selection.entityType)
        )),
        recurrenceTypes: extractEntitiesIds(state.recurrenceTypes),
        recurrenceStatuses: extractEntitiesIds(state.recurrenceStatuses),
        mfoConfigurationTypes: extractEntitiesIds(state.mfoConfigurationTypes),
        markerTypes: extractEntitiesIds(state.markerTypes),
        markerStatus: extractMarkerStatus(state.markerStatus),
        processorLogEntryType: extractProcessorLogEntryType(state.processorLogEntryType),
        errorCode: extractErrorCode(state.errorCode),
        scope: state.scope,
        transactionIds: state.transactionIds,
        datesType: state.datesType,
        recurrentFilter: state.recurrentFilter,
        timeZoneOffsetHours: state.timeZoneOffsetHours,
        csvCharset: state.csvCharset,
    }
}

/**
 * What the filters decide about the search, to tell whether they still match the applied
 * template. A relative range keeps its mode and count, not its dates, which move with the
 * clock; criteria and multiget selections compare regardless of their order.
 */
const getTemplateFingerprint = (state: SearchUIFiltersState): string => {
    const searchCriteria = extractSearchCriteriaFromState(state)
    const {dateRangeSpecType, beforeCount} = state.dateRangeSpec
    const exact = dateRangeSpecType === 'EXACTLY'
    const counted = dateRangeSpecType === 'DAYS_BEFORE' || dateRangeSpecType === 'HOURS_BEFORE'

    return JSON.stringify({
        ...searchCriteria,
        criteria: [...state.criteria].sort(),
        multigetCriteria: [...searchCriteria.multigetCriteria]
            .sort((left, right) => left.entityType.localeCompare(right.entityType)),
        dateRangeSpecType,
        beforeCount: counted ? beforeCount : null,
        dateFrom: exact ? searchCriteria.dateFrom : null,
        dateTo: exact ? searchCriteria.dateTo : null,
    })
}

/** The applied template no longer matches the filters, so saving it or discarding the changes makes sense. */
export const isSearchUITemplateModified = (state: SearchUIFiltersState): boolean => (
    state.template !== null
    && state.templateBaseline !== null
    && getTemplateFingerprint(state) !== state.templateBaseline
)

const isSearchUITemplatePristine = (state: SearchUIFiltersState): boolean => (
    state.template !== null
    && state.templateBaseline !== null
    && getTemplateFingerprint(state) === state.templateBaseline
)

const captureTemplateBaseline = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
): void => {
    const state = get()
    const templateBaseline = state.template === null ? null : getTemplateFingerprint(state)
    if (templateBaseline !== state.templateBaseline) {
        set(draft => {
            draft.templateBaseline = templateBaseline
        })
    }
}

/** Filling the statuses once they load is not the user's change: a pristine template stays pristine. */
const refreshPristineTemplateBaseline = (
    set: ZustandStoreImmerSet<SearchUIFiltersStore>,
    get: ZustandStoreGet<SearchUIFiltersStore>,
    templatePristine: boolean,
): void => {
    if (templatePristine) {
        captureTemplateBaseline(set, get)
    }
}

const getTemplate = (templateName: string, store: SearchUIFiltersStore): SearchUITemplate => ({
    name: templateName,
    searchConditions: {
        criteria: store.criteria,
        multigetCriteria: store.multigetCriteria,
        exactSearchLabel: store.exactSearchLabel,
        exactSearchValue: store.exactSearchValue,
        ordersSearchLabel: store.ordersSearchLabel,
        ordersSearchValue: store.ordersSearchValue,
        customerLevel: store.customerLevel,
        status: store.status,
        otpStatus: store.otpStatus,
        currencies: store.currencies,
        countries: store.countries,
        threeD: store.threeD,
        orderDateType: store.orderDateType,
        dateRangeSpec: store.dateRangeSpec,
        projectCurrency: store.projectCurrency,
        cardTypes: store.cardTypes,
        transactionTypes: store.transactionTypes,
        transactionStatuses: store.transactionStatuses,
        transactionSessionStatusGroup: store.transactionSessionStatusGroup,
        transactionSessionStatuses: store.transactionSessionStatuses,
        grouping: store.grouping,
        recurrenceTypes: store.recurrenceTypes,
        recurrenceStatuses: store.recurrenceStatuses,
        mfoConfigurationTypes: store.mfoConfigurationTypes,
        markerTypes: store.markerTypes,
        markerStatus: store.markerStatus,
        processorLogEntryType: store.processorLogEntryType,
        errorCode: store.errorCode,
        scope: store.scope,
        transactionIds: store.transactionIds,
        datesType: store.datesType,
        recurrentFilter: store.recurrentFilter,
        timeZoneOffsetHours: store.timeZoneOffsetHours,
        csvCharset: store.csvCharset,
    },
})

const calculateNonExactDates = (
    dateRangeSpec: DateRangeSpec,
    timeZone: string | null = SEARCH_UI_NON_EXACT_DEFAULT_TIME_ZONE,
): DateRangeSpec => {
    const nowLocal = dayjs()
    const nowServer = timeZone ? dayjs().utc().tz(timeZone) : dayjs()

    let from: Dayjs = dateRangeSpec.dateFrom ? dayjs(dateRangeSpec.dateFrom)
        : getSearchUIInitialDateFrom()
    let to: Dayjs = dateRangeSpec.dateTo ? dayjs(dateRangeSpec.dateTo)
        : getSearchUIInitialDateTo()

    // endOf мы тут используем только при работе с месяцами или неделями. в случае дня, бд не различает начало и конец
    // поэтом указываем начало следующего дня
    switch (dateRangeSpec.dateRangeSpecType) {
        case 'EXACTLY':
            throw new Error('Don\'t do like this')
        case 'DATE_INDEPENDENT':
            break
        case 'TODAY':
            from = nowLocal.startOf('day')
            to = nowLocal.startOf('day').add(1, 'day')
            break
        case 'YESTERDAY':
            from = nowLocal.startOf('day').subtract(1, 'd')
            to = nowLocal.startOf('day')
            break
        case 'THIS_WEEK':
            from = nowLocal.startOf('isoWeek')
            to = nowLocal.endOf('isoWeek').add(1, 'day').startOf('day')
            break
        case 'LAST_WEEK':
            from = nowLocal.startOf('isoWeek').subtract(1, 'week')
            to = nowLocal.endOf('isoWeek').subtract(1, 'week').add(1, 'day').startOf('day')
            break
        case 'THIS_MONTH':
            from = nowLocal.startOf('month')
            to = nowLocal.endOf('month').add(1, 'day').startOf('day')
            break
        case 'LAST_MONTH':
            from = nowLocal.startOf('month').subtract(1, 'month')
            to = nowLocal.subtract(1, 'month').endOf('month').add(1, 'day').startOf('day')
            break
        case 'DAYS_BEFORE':
            if (dateRangeSpec.beforeCount === null) {
                throw new Error('Don\'t do like this')
            }
            // As Wicket's DateRange.daysBefore (Production Bug #22516): N days back from now and the end a day
            // ahead, not whole calendar days — those caught the extra hours of the first day (#174531).
            from = nowServer.subtract(dateRangeSpec.beforeCount, 'day')
            to = nowServer.add(1, 'day')
            break
        case 'HOURS_BEFORE':
            if (dateRangeSpec.beforeCount === null) {
                throw new Error('Don\'t do like this')
            }
            to = nowServer
            from = nowServer.subtract(dateRangeSpec.beforeCount, 'hour')
            break
        default:
            exhaustiveCheck(dateRangeSpec.dateRangeSpecType)
    }

    return {
        dateRangeSpecType: dateRangeSpec.dateRangeSpecType,
        dateFrom: applyDateOnlyTimeZone(from, timeZone).toDate(),
        dateTo: applyDateOnlyTimeZone(to, timeZone).toDate(),
        beforeCount: dateRangeSpec.beforeCount,
    }
}

type OrderSearchInputType = {
    type: 'string' | 'integer' | 'amount' | 'ip' | 'country' | 'card6and4' | 'url'
    maxLength: number
}

export const OrdersSearchLabelsConfig: Readonly<Record<OrderSearchLabel, OrderSearchInputType>> = {
    'merchant_invoice_id': { type: 'string', maxLength: 128 },
    'order_id': { type: 'integer', maxLength: 10 },
    'processor_order_id': { type: 'string', maxLength: 128 },
    'purpose': { type: 'string', maxLength: 128 },
    'transaction_amount': { type: 'amount', maxLength: 128 },
    'session_token': { type: 'string', maxLength: 36 },
    // No length limit: a long URL with a path is fine, only its hostname is searched for.
    'request_source': { type: 'url', maxLength: Number.POSITIVE_INFINITY },
    'customer_phone': { type: 'string', maxLength: 128 },
    'customer_email': { type: 'string', maxLength: 128 },
    'customer_ip': { type: 'ip', maxLength: 128 },
    'customer_ip_country': { type: 'country', maxLength: 128 },
    'customer_billing_country': { type: 'country', maxLength: 128 },
    'customer_dna_id': { type: 'integer', maxLength: 10 },
    'customer_id': { type: 'integer', maxLength: 10 },
    'merchant_customer_identifier': { type: 'string', maxLength: 128 },
    'batch_id': { type: 'integer', maxLength: 10 },
    'source_bank_name': { type: 'string', maxLength: 128 },
    'source_country': { type: 'country', maxLength: 128 },
    'source_from_order_id': { type: 'integer', maxLength: 10 },
    'source_bin': { type: 'integer', maxLength: 6 },
    'source_bin_range_from_order_id': { type: 'integer', maxLength: 10 },
    'source_last4': { type: 'string', maxLength: 4 },
    'source_bin_last4': { type: 'card6and4', maxLength: 128 },
    'source_auth_code': { type: 'string', maxLength: 10 },
    'source_arn': { type: 'string', maxLength: 64 },
    'source_rrn': { type: 'string', maxLength: 20 },
    'source_card_holder': { type: 'string', maxLength: 128 },
    'source_card_ref_id': { type: 'integer', maxLength: 10 },
    'dest_bank_name': { type: 'string', maxLength: 128 },
    'dest_country': { type: 'country', maxLength: 128 },
    'dest_from_order_id': { type: 'integer', maxLength: 10 },
    'dest_bin': { type: 'integer', maxLength: 6 },
    'dest_bin_range_from_order_id': { type: 'integer', maxLength: 10 },
    'dest_last4': { type: 'string', maxLength: 4 },
    'dest_bin_last': { type: 'card6and4', maxLength: 128 },
    'dest_auth_code': { type: 'string', maxLength: 10 },
    'dest_arn': { type: 'string', maxLength: 64 },
    'dest_rrn': { type: 'string', maxLength: 20 },
    'dest_card_ref_id': { type: 'integer', maxLength: 10 },
    'account_number': { type: 'string', maxLength: 64 },
    'routing_number': { type: 'string', maxLength: 16 },
    'reader_key_serial_number': { type: 'string', maxLength: 16 },
    'reader_device_serial_number': { type: 'string', maxLength: 16 },
    'device_serial_number': { type: 'string', maxLength: 64 },
    'phone_serial_number': { type: 'string', maxLength: 128 },
    'phone_imei': { type: 'string', maxLength: 128 },
    'reader_id': { type: 'string', maxLength: 128 },
    'registration_info_id': { type: 'string', maxLength: 128 },
    'inn': { type: 'string', maxLength: 128 },
    'mtcn': { type: 'string', maxLength: 128 },
    'rebill': { type: 'string', maxLength: 128 },
    'swift_number': { type: 'string', maxLength: 128 },
    'webmoney_account': { type: 'string', maxLength: 128 },
    'yamoney_account': { type: 'string', maxLength: 128 },
    'wire_account': { type: 'string', maxLength: 128 },
    'card_number_hash_hash': { type: 'integer', maxLength: 10 },
}
