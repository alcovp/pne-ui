import ArrowOutwardIcon from '@mui/icons-material/ArrowOutward'
import {Box, ButtonBase, IconButton, Stack, Tooltip} from '@mui/material'
import {type Theme, ThemeProvider, useTheme} from '@mui/material/styles'
import * as React from 'react'

import {pneActionSpacing} from '../actionSpacing'
import {createAutoTestAttributes} from './AutoTestAttribute'
import {copyTextToClipboard} from './copyTextToClipboard'
import {overlayActions} from './overlay/overlayStore'
import {PneBreadcrumbs, type PneBreadcrumbItem} from './PneBreadcrumbs'

/** CSS custom property on `<html>` with the height of the sticky page header, for what sticks under it. */
export const PNE_PAGE_HEADER_HEIGHT_VARIABLE = '--pne-page-header-height'

/** Room left at the start of the header for a menu button that overlays the page on narrow screens. */
export type PnePageHeaderMenuInset = {
    /** Viewport width up to which the menu button overlays the page. */
    maxWidth: number
    inset: number
}

/** The Paynet left menu: up to 1080px it is a 48x64 button over the start of the page. */
export const PAYNET_LEFT_MENU_PAGE_HEADER_INSET = {maxWidth: 1080, inset: 56} as const satisfies PnePageHeaderMenuInset

export type PnePageHeaderEntity = {
    /** `id` of the crumb in `breadcrumbs` that stands for the entity; it shows the entity's id and name. */
    crumbId: string
    /** Shown in the crumb; a click copies it, unless the crumb is a link (to the entity's page, on its tabs). */
    id: string
    name?: string
    /** A small ↗ right after the entity's crumb, e.g. to the entity's orders. */
    link?: {
        href: string
        /** Tooltip and accessible name. */
        label: string
        autoTestId?: string
    }
}

export type PnePageHeaderLabels = {
    /** Accessible name of the trail. */
    breadcrumbs?: string
    /** The button of the folded middle of the trail. */
    more?: string
    /** Tooltip of the entity's id where a click copies it. */
    copy?: string
    /** Message when the clipboard refuses the id; a copy that works only turns the icon into a check. */
    copyFailed?: string
}

export type PnePageHeaderProps = {
    /** Already localized. The last crumb names the page: the header has no title of its own. */
    breadcrumbs: readonly PneBreadcrumbItem[]
    entity?: PnePageHeaderEntity
    /** The page's actions, right of the trail. They take a row of their own only when even the folded trail does not fit. */
    actions?: React.ReactNode
    /** A row across the whole header under the trail and the actions. */
    notice?: React.ReactNode
    /**
     * Sticks to the top while the page scrolls and publishes its height in `--pne-page-header-height`;
     * `false` scrolls with the page and publishes 0.
     */
    sticky?: boolean
    /** Bridge/router-aware anchor for the crumbs and the entity's link, as in PneBreadcrumbs. */
    linkComponent?: React.ElementType
    menuInset?: PnePageHeaderMenuInset
    labels?: PnePageHeaderLabels
    /** Locator of the header's row. */
    autoTestId?: string
    /** Value of the row's locator, e.g. the id of the order the page shows. */
    autoTestValue?: string | number
}

/** PneBreadcrumbs' "..." button, a small IconButton, while the trail is not folded to show it. */
const FOLDED_MORE_WIDTH = 34

const NO_LABELS: PnePageHeaderLabels = {}

const outerWidth = (element: Element) => {
    const style = window.getComputedStyle(element)
    return (
        element.getBoundingClientRect().width +
        (Number.parseFloat(style.marginLeft) || 0) +
        (Number.parseFloat(style.marginRight) || 0)
    )
}

/**
 * Width of the trail folded into "...": the first crumb, the button, the crumbs that keep their place and the
 * last crumb, the narrowest PneBreadcrumbs gets. Read off its list, folded or not.
 */
const measureFoldedBreadcrumbsWidth = (list: HTMLElement): number => {
    const previousWidth = list.style.width
    // A squeezed list wraps and shrinks its crumbs; at its natural width each one is whole.
    list.style.width = 'max-content'
    try {
        const children = [...list.children]
        const crumbs = children.filter(child => child.classList.contains('MuiBreadcrumbs-li'))
        const separator = children.find(child => child.classList.contains('MuiBreadcrumbs-separator'))
        if (crumbs.length < 3 || !separator) {
            return Math.ceil(list.getBoundingClientRect().width)
        }
        const folded = crumbs.some(crumb => crumb.querySelector('[aria-haspopup="menu"]'))
        const kept = crumbs.slice(1, -1).filter(crumb => crumb.querySelector('[data-pne-breadcrumb-keep="true"]'))
        const more = folded
            ? outerWidth(crumbs.find(crumb => crumb.querySelector('[aria-haspopup="menu"]')) as Element)
            : FOLDED_MORE_WIDTH
        const shown = 3 + kept.length
        return Math.ceil(
            outerWidth(crumbs[0]) +
                more +
                kept.reduce((sum, crumb) => sum + outerWidth(crumb), 0) +
                outerWidth(crumbs[crumbs.length - 1]) +
                (shown - 1) * outerWidth(separator),
        )
    } finally {
        list.style.width = previousWidth
    }
}

type SizedRootProps = {ownerState: {size?: unknown}}

/** The theme's entry of a control whose look reads `ownerState.size`, with that size passed through `map` first. */
const withSize = <T,>(entry: T, map: (size: unknown) => unknown): T => {
    const styleOverrides = (entry as {styleOverrides?: {root?: unknown}} | undefined)?.styleOverrides
    const root = styleOverrides?.root
    if (typeof root !== 'function') {
        return entry
    }
    return {
        ...entry,
        styleOverrides: {
            ...styleOverrides,
            root: (props: SizedRootProps) =>
                root({...props, ownerState: {...props.ownerState, size: map(props.ownerState.size)}}),
        },
    }
}

const largeToMedium = (size: unknown) => (size === 'large' ? 'medium' : size)

/**
 * The row is 64px around 32px controls. A page sizes its controls for its own bar elsewhere (40px buttons beside
 * the title under the old menu): in the row a large button or icon button takes the medium size (32px) and a
 * group of toggles the small one (32px). Outside the row the same controls keep the size the page gave them.
 */
const compactControlsTheme = (outer: Theme): Theme => ({
    ...outer,
    components: {
        ...outer.components,
        MuiButton: withSize(outer.components?.MuiButton, largeToMedium),
        MuiIconButton: withSize(outer.components?.MuiIconButton, largeToMedium),
        MuiToggleButtonGroup: withSize(outer.components?.MuiToggleButtonGroup, () => 'small'),
    },
})

const CompactControls = ({children}: {children: React.ReactNode}) => {
    const outer = useTheme()
    const theme = React.useMemo(() => compactControlsTheme(outer), [outer])
    return <ThemeProvider theme={theme}>{children}</ThemeProvider>
}

/** How long the copy icon stays a check mark before it turns back, as on the order page. */
const COPY_FEEDBACK_MS = 1500
const COPY_POP_MS = 220
const COPY_SETTLE_MS = 180
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'
// The order page's check: #2BA55D in the light theme, the theme's light success green in the dark one.
const copySuccessColor = (theme: Theme) => (theme.palette.mode === 'light' ? '#2BA55D' : theme.palette.success.light)

/** The copy glyph of the order page (UI Kit): two cards, the one behind at 40%. */
const CopyGlyph = () => (
    <svg width={16} height={16} viewBox='0 0 16 16' fill='none' aria-hidden='true'>
        <path
            d='M10.6663 8.5987V11.3987C10.6663 13.732 9.73301 14.6654 7.39967 14.6654H4.59967C2.26634 14.6654 1.33301 13.732 1.33301 11.3987V8.5987C1.33301 6.26536 2.26634 5.33203 4.59967 5.33203H7.39967C9.73301 5.33203 10.6663 6.26536 10.6663 8.5987Z'
            stroke='currentColor'
            strokeLinecap='round'
            strokeLinejoin='round'
        />
        <path
            opacity={0.4}
            d='M14.6663 4.5987V7.3987C14.6663 9.73203 13.733 10.6654 11.3997 10.6654H10.6663V8.5987C10.6663 6.26536 9.73301 5.33203 7.39967 5.33203H5.33301V4.5987C5.33301 2.26536 6.26634 1.33203 8.59967 1.33203H11.3997C13.733 1.33203 14.6663 2.26536 14.6663 4.5987Z'
            stroke='currentColor'
            strokeLinecap='round'
            strokeLinejoin='round'
        />
    </svg>
)

const CheckGlyph = () => (
    <svg width={16} height={16} viewBox='0 0 16 16' aria-hidden='true'>
        <path
            fillRule='evenodd'
            clipRule='evenodd'
            d='M15.74 2.67347L5.74002 13.6735C5.55606 13.8758 5.29726 13.994 5.02386 14.0005C4.75047 14.007 4.48634 13.9013 4.29297 13.7079L0.292969 9.7079L1.70718 8.29369L4.9656 11.5521L14.2601 1.32812L15.74 2.67347Z'
            fill='currentColor'
        />
    </svg>
)

/**
 * The copy icon answers the click in place, as on the order page: it turns into a check that pops in, and turns
 * back with a shorter settle when the time is up. Only transform moves, so a paused animation never hides it.
 */
const CopyFeedbackIcon = ({copied}: {copied: boolean}) => {
    const [settling, setSettling] = React.useState(false)
    const previousRef = React.useRef(copied)

    React.useEffect(() => {
        const reverted = previousRef.current && !copied
        previousRef.current = copied
        if (!reverted) {
            return
        }
        setSettling(true)
        const timeout = setTimeout(() => setSettling(false), COPY_SETTLE_MS)
        return () => clearTimeout(timeout)
    }, [copied])

    return (
        <Box
            component='span'
            data-pne-copy-icon='true'
            data-copied={copied ? 'true' : undefined}
            sx={theme => ({
                alignItems: 'center',
                display: 'inline-flex',
                flexShrink: 0,
                height: 16,
                justifyContent: 'center',
                width: 16,
                ...(copied
                    ? {
                          animation: `pnePageHeaderCopyPop ${COPY_POP_MS}ms ease-out`,
                          color: copySuccessColor(theme),
                          '@keyframes pnePageHeaderCopyPop': {
                              '0%': {transform: 'scale(0.6)'},
                              '60%': {transform: 'scale(1.15)'},
                              '100%': {transform: 'scale(1)'},
                          },
                          [REDUCED_MOTION]: {animation: 'none'},
                      }
                    : settling
                      ? {
                            animation: `pnePageHeaderCopySettle ${COPY_SETTLE_MS}ms ease-out`,
                            '@keyframes pnePageHeaderCopySettle': {
                                '0%': {transform: 'scale(0.85)'},
                                '100%': {transform: 'scale(1)'},
                            },
                            [REDUCED_MOTION]: {animation: 'none'},
                        }
                      : {}),
            })}
        >
            {copied ? <CheckGlyph /> : <CopyGlyph />}
        </Box>
    )
}

type EntityLabelProps = {
    entity: PnePageHeaderEntity
    copyable: boolean
    labels: PnePageHeaderLabels
}

const EntityLabel = ({entity, copyable, labels}: EntityLabelProps) => {
    const [copied, setCopied] = React.useState(false)
    const resetTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    React.useEffect(() => () => clearTimeout(resetTimeoutRef.current), [])

    // No snackbar for a copy that worked: the icon that was clicked says so. Only a refusal, which nothing
    // else would show, raises one.
    const copy = async () => {
        if (await copyTextToClipboard(entity.id)) {
            clearTimeout(resetTimeoutRef.current)
            setCopied(true)
            resetTimeoutRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
        } else if (labels.copyFailed) {
            overlayActions.showTransientError({message: labels.copyFailed})
        }
    }

    return (
        <Box component='span' sx={{alignItems: 'center', display: 'inline-flex', gap: '8px', minWidth: 0}}>
            {copyable ? (
                <Tooltip title={labels.copy ?? ''} disableHoverListener={!labels.copy}>
                    <ButtonBase
                        disableRipple
                        onClick={() => void copy()}
                        {...createAutoTestAttributes('copy-entity-id')}
                        sx={{
                            alignItems: 'center',
                            borderRadius: '4px',
                            color: 'primary.main',
                            display: 'inline-flex',
                            flexShrink: 0,
                            font: 'inherit',
                            fontWeight: 400,
                            gap: '4px',
                            '&.Mui-focusVisible': {
                                outline: '2px solid',
                                outlineColor: 'primary.main',
                                outlineOffset: '2px',
                            },
                        }}
                    >
                        <CopyFeedbackIcon copied={copied} />
                        {entity.id}
                    </ButtonBase>
                </Tooltip>
            ) : (
                <Box component='span' sx={{flexShrink: 0, fontWeight: 400}}>
                    {entity.id}
                </Box>
            )}
            {entity.name && (
                <Box
                    component='span'
                    sx={{minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}
                >
                    {entity.name}
                </Box>
            )}
        </Box>
    )
}

type EntityLinkProps = {
    link: NonNullable<PnePageHeaderEntity['link']>
    linkComponent: React.ElementType
}

const EntityLink = ({link, linkComponent}: EntityLinkProps) => (
    <Tooltip title={link.label}>
        <IconButton
            component={linkComponent}
            href={link.href}
            size='small'
            color='primary'
            aria-label={link.label}
            {...createAutoTestAttributes(link.autoTestId ?? 'entity-link')}
            sx={{flexShrink: 0, height: 24, width: 24}}
        >
            <ArrowOutwardIcon sx={{fontSize: 16}} />
        </IconButton>
    </Tooltip>
)

/**
 * The header of an application page: one row of the breadcrumbs and the page's actions, with a line under it.
 * The last crumb names the page; the crumb of the page's entity holds its id and name and never folds away.
 */
export const PnePageHeader = ({
    breadcrumbs,
    entity,
    actions,
    notice,
    sticky = true,
    linkComponent = 'a',
    menuInset,
    labels = NO_LABELS,
    autoTestId = 'page-header',
    autoTestValue,
}: PnePageHeaderProps) => {
    const rootRef = React.useRef<HTMLDivElement | null>(null)
    const trailRef = React.useRef<HTMLDivElement | null>(null)
    const [foldedWidth, setFoldedWidth] = React.useState<number>()

    const items = React.useMemo(() => {
        if (!entity) {
            return breadcrumbs
        }
        return breadcrumbs.map(item => {
            if (item.id !== entity.crumbId) {
                return item
            }
            const copyable = item.type === 'text'
            return {
                ...item,
                label: <EntityLabel entity={entity} copyable={copyable} labels={labels} />,
                tooltip: entity.name ? `${entity.id} ${entity.name}` : entity.id,
                keepVisible: true,
                endAdornment: entity.link ? <EntityLink link={entity.link} linkComponent={linkComponent} /> : undefined,
            }
        })
    }, [breadcrumbs, entity, labels, linkComponent])

    // The trail asks for its folded width only: anything wider it takes from the free room, and PneBreadcrumbs
    // folds itself when the room is short. The width depends on the labels only, so the layout cannot feed back.
    React.useLayoutEffect(() => {
        const list = trailRef.current?.querySelector('ol')
        if (list) {
            setFoldedWidth(measureFoldedBreadcrumbsWidth(list))
        }
    }, [items])

    React.useLayoutEffect(() => {
        const root = rootRef.current
        if (!root) {
            return
        }
        const html = root.ownerDocument.documentElement
        const publish = () => {
            html.style.setProperty(
                PNE_PAGE_HEADER_HEIGHT_VARIABLE,
                sticky ? `${Math.round(root.getBoundingClientRect().height)}px` : '0px',
            )
        }
        publish()
        const ResizeObserverConstructor = root.ownerDocument.defaultView?.ResizeObserver
        const observer = ResizeObserverConstructor ? new ResizeObserverConstructor(publish) : undefined
        observer?.observe(root)
        return () => {
            observer?.disconnect()
            html.style.removeProperty(PNE_PAGE_HEADER_HEIGHT_VARIABLE)
        }
    }, [sticky])

    const hasActions = actions !== undefined && actions !== null && actions !== false

    return (
        <Box
            ref={rootRef}
            data-pne-page-header='true'
            sx={{
                position: sticky ? 'sticky' : 'relative',
                top: 0,
                zIndex: 888,
                bgcolor: 'background.default',
                borderBottom: '1px solid',
                borderColor: 'primary.main',
                minWidth: 0,
            }}
        >
            <Box
                data-pne-page-header-row='true'
                {...createAutoTestAttributes(autoTestId, autoTestValue)}
                sx={{
                    alignItems: 'center',
                    boxSizing: 'border-box',
                    columnGap: '16px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    minHeight: '64px',
                    minWidth: 0,
                    px: '15px',
                    py: '16px',
                    rowGap: '8px',
                    ...(menuInset && {
                        [`@media (max-width: ${menuInset.maxWidth}px)`]: {pl: `${menuInset.inset}px`},
                    }),
                }}
            >
                <Box
                    ref={trailRef}
                    data-pne-page-header-trail='true'
                    style={foldedWidth === undefined ? undefined : {minWidth: `min(${foldedWidth}px, 100%)`}}
                    sx={{
                        alignItems: 'center',
                        display: 'flex',
                        flex: '1 1 0',
                        // The trail's line box: folding into "..." leaves the header as tall, the 34px button
                        // runs into the padding instead, cut only at the sides.
                        height: '24px',
                        minWidth: 0,
                        overflow: 'hidden',
                        '@supports (overflow: clip)': {overflowX: 'clip', overflowY: 'visible'},
                    }}
                >
                    <PneBreadcrumbs
                        items={items}
                        linkComponent={linkComponent}
                        ariaLabel={labels.breadcrumbs}
                        moreLabel={labels.more}
                    />
                </Box>
                {hasActions && (
                    <Stack
                        direction='row'
                        data-pne-page-header-actions='true'
                        sx={{
                            alignItems: 'center',
                            flex: '0 1 auto',
                            flexWrap: 'wrap',
                            gap: pneActionSpacing.groups,
                            justifyContent: 'flex-end',
                            minWidth: 0,
                            ml: 'auto',
                            '&:empty': {display: 'none'},
                            // The row is 64px around 32px controls (compactControlsTheme). A checkbox or a radio
                            // keeps MUI's hit area around its box (38px around the small one, 42px around the
                            // medium one): it reaches into the row's padding instead of making the row taller.
                            '& .MuiCheckbox-sizeSmall, & .MuiRadio-sizeSmall': {marginBlock: '-3px'},
                            '& .MuiCheckbox-sizeMedium, & .MuiRadio-sizeMedium': {marginBlock: '-5px'},
                        }}
                    >
                        <CompactControls>{actions}</CompactControls>
                    </Stack>
                )}
                {notice !== undefined && notice !== null && notice !== false && (
                    // A notice that draws nothing leaves no empty row, and no row gap, behind.
                    <Box sx={{flexBasis: '100%', minWidth: 0, '&:empty': {display: 'none'}}}>{notice}</Box>
                )}
            </Box>
        </Box>
    )
}
