import Box, {type BoxProps} from '@mui/material/Box'
import IconButton, {type IconButtonProps} from '@mui/material/IconButton'
import Modal, {type ModalProps} from '@mui/material/Modal'
import Typography, {type TypographyProps} from '@mui/material/Typography'
import {styled, type SxProps, type Theme} from '@mui/material/styles'
import * as React from 'react'
import {resolvePneSemanticPalette} from '../createTheme'
import {PneCloseIcon} from './dropdown/dropdownLook'
import {pneIconActionSx} from './iconActionLook'
import {PneSurface, PneSurfaceBody, PneSurfaceFooter, PneSurfaceHeader} from './internal/PneSurface'
import {hasRenderableContent} from './internal/hasRenderableContent'
import {PneToneGlyph} from './internal/toneGlyphs'
import {usePneModalFrame} from './internal/usePneModalFrame'

export type PneModalDataAttributes = {
    [attribute: `data-${string}`]: string | number | boolean | undefined
}

export type PneModalCloseReason = Parameters<NonNullable<ModalProps['onClose']>>[1] | 'closeButtonClick'

export type PneModalCloseEvent = React.SyntheticEvent

export type PneModalCloseHandler = (event: PneModalCloseEvent, reason: PneModalCloseReason) => void

export type PneModalRootProps = Pick<
    ModalProps,
    | 'classes'
    | 'className'
    | 'container'
    | 'disablePortal'
    | 'disableScrollLock'
    | 'hideBackdrop'
    | 'keepMounted'
    | 'sx'
>

type ManagedContainerAttribute =
    | 'aria-describedby'
    | 'aria-hidden'
    | 'aria-label'
    | 'aria-labelledby'
    | 'aria-modal'
    | 'children'
    | 'className'
    | 'dangerouslySetInnerHTML'
    | 'hidden'
    | 'inert'
    | 'role'
    | 'style'

export type PneModalContainerProps = Omit<React.HTMLAttributes<HTMLDivElement>, ManagedContainerAttribute> &
    PneModalDataAttributes

export type PneModalCloseButtonProps = Omit<
    IconButtonProps<'button'>,
    'LinkComponent' | 'children' | 'component' | 'dangerouslySetInnerHTML' | 'href' | 'onClick' | 'sx' | 'type' | 'to'
> &
    PneModalDataAttributes

export type PneModalContainerSlotProps = PneModalContainerProps & {
    sx?: SxProps<Theme>
}

export type PneModalBoxSlotProps = Omit<BoxProps<'div'>, 'children' | 'component' | 'dangerouslySetInnerHTML'> &
    PneModalDataAttributes

export type PneModalTitleSlotProps = Omit<
    TypographyProps<'h3'>,
    'children' | 'component' | 'dangerouslySetInnerHTML' | 'id'
> & {
    component?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
} & PneModalDataAttributes

export type PneModalSubtitleSlotProps = Omit<
    TypographyProps,
    'children' | 'component' | 'dangerouslySetInnerHTML' | 'id'
> & {
    component?: 'p' | 'span'
} & PneModalDataAttributes

export interface PneModalSlotProps {
    body?: PneModalBoxSlotProps
    blockingOverlay?: PneModalBoxSlotProps
    closeButton?: PneModalCloseButtonProps
    container?: PneModalContainerSlotProps
    footer?: PneModalBoxSlotProps
    header?: PneModalBoxSlotProps
    subtitle?: PneModalSubtitleSlotProps
    title?: PneModalTitleSlotProps
}

export type PneModalTitle = React.ReactNode

/**
 * `action` is the UI Kit Action window: a decision on one action that asks for nothing to be filled in. The sign
 * of its tone stands in a circle over the title and the text, all in the middle; the buttons stand at the right;
 * there are no lines. A window with fields or a table is the default one.
 */
export type PneModalVariant = 'default' | 'action'

/** The tone of an action window: `warning` a weighty step, `danger` a destructive one, `info` a neutral one. */
export type PneModalTone = 'info' | 'warning' | 'danger'

type PneModalAccessibleName =
    | {
          /** Fallback used when the title value is null or empty. Components that render null must be omitted explicitly. */
          ariaLabel?: string
          title: PneModalTitle
      }
    | {
          ariaLabel: string
          title?: null
      }

type PneModalOwnProps = {
    actions?: React.ReactNode
    ariaDescribedBy?: string
    blockingOverlay?: React.ReactNode
    children?: React.ReactNode
    className?: string
    /** Optional localized label. Falls back to `Close`. */
    closeLabel?: string
    containerSx?: SxProps<Theme>
    hideCloseButton?: boolean
    modalProps?: PneModalRootProps
    /**
     * A person can move the window by its header. The window stays whole inside the page and opens centred
     * again next time. The text of the header is not selectable in such a window.
     */
    movable?: boolean
    onClose: PneModalCloseHandler
    open: boolean
    /**
     * A person can resize the window by its lower right corner, between the minimum and the maximum its styles
     * give and the edges of the page. The body takes the height that is left and scrolls.
     */
    resizable?: boolean
    slotProps?: PneModalSlotProps
    subtitle?: React.ReactNode
    /** `action`: the window of a decision on one action (see `PneModalVariant`). */
    variant?: PneModalVariant
    /** The tone of an action window, the colour of its sign. Default `warning`. */
    tone?: PneModalTone
    /** The glyph in the circle of an action window instead of the sign of its tone (a bin for a removal). */
    icon?: React.ReactNode
}

export type PneModalProps = PneModalOwnProps & PneModalAccessibleName & PneModalDataAttributes

const PneModal = function PneModal({
    ref,
    ...props
}: React.PropsWithoutRef<PneModalProps> & {ref?: React.Ref<HTMLDivElement>}) {
    const {
        actions,
        ariaDescribedBy,
        ariaLabel,
        blockingOverlay,
        children,
        className,
        closeLabel = 'Close',
        containerSx,
        hideCloseButton = false,
        modalProps,
        movable = false,
        onClose,
        open,
        resizable = false,
        slotProps,
        subtitle,
        title,
        variant = 'default',
        tone = 'warning',
        icon,
        ...directContainerDataAttributes
    } = props
    const isAction = variant === 'action'

    const [containerElement, setContainerElement] = React.useState<HTMLDivElement | null>(null)
    const focusBeforeBlockingRef = React.useRef<HTMLElement | null>(null)
    const setContainerAnchorRef = React.useCallback((anchor: HTMLSpanElement | null) => {
        const nextContainer = anchor?.parentElement as HTMLDivElement | undefined
        setContainerElement(currentContainer =>
            currentContainer === nextContainer ? currentContainer : (nextContainer ?? null),
        )
    }, [])
    const generatedTitleId = React.useId()
    const generatedSubtitleId = React.useId()
    const hasTitle = hasRenderableContent(title)
    const hasSubtitle = hasRenderableContent(subtitle)
    const isBlocked = hasRenderableContent(blockingOverlay)
    const titleId = hasTitle ? generatedTitleId : undefined
    const subtitleId = hasSubtitle ? generatedSubtitleId : undefined
    const resolvedAriaLabel = normalizeLabel(ariaLabel)
    const windowFrame = usePneModalFrame({container: containerElement, movable, open, resizable})
    const hasBody = hasRenderableContent(children)

    React.useLayoutEffect(() => exposeForwardedRef(ref, containerElement), [containerElement, ref])

    React.useEffect(() => {
        const container = containerElement
        if (!open || !container) {
            focusBeforeBlockingRef.current = null
            return undefined
        }

        if (isBlocked) {
            const activeElement = document.activeElement
            if (
                activeElement instanceof HTMLElement &&
                activeElement !== container &&
                container.contains(activeElement)
            ) {
                focusBeforeBlockingRef.current = activeElement
            }
            return registerBlockingDialog(container)
        }

        const elementToRestore = focusBeforeBlockingRef.current
        focusBeforeBlockingRef.current = null
        if (elementToRestore?.isConnected && container.contains(elementToRestore)) {
            elementToRestore.focus({preventScroll: true})
        }
        return undefined
    }, [containerElement, isBlocked, open])

    warnAboutMissingAccessibleName(open, hasTitle, resolvedAriaLabel)

    const resolvedContainerProps = sanitizeContainerProps({
        ...slotProps?.container,
        ...pickDataAttributes(directContainerDataAttributes),
    })
    const {
        'aria-busy': containerAriaBusy,
        sx: containerSlotSx,
        tabIndex: containerTabIndex,
        ...forwardedContainerProps
    } = resolvedContainerProps
    const resolvedCloseButtonProps = sanitizeCloseButtonProps({
        ...slotProps?.closeButton,
    })
    const {'aria-label': closeButtonAriaLabel, ...forwardedCloseButtonProps} = resolvedCloseButtonProps
    const {sx: modalRootSx, ...forwardedModalProps} = sanitizeModalRootProps(modalProps)
    const forwardedHeaderProps = sanitizeFixedElementProps(slotProps?.header)
    const forwardedBodyProps = sanitizeFixedElementProps(slotProps?.body)
    const forwardedFooterProps = sanitizeFixedElementProps(slotProps?.footer)
    const forwardedBlockingOverlayProps = sanitizeFixedElementProps(slotProps?.blockingOverlay)
    const {component: titleComponent, sx: titleSx, ...forwardedTitleProps} = sanitizeTitleSlotProps(slotProps?.title)
    const {
        component: subtitleComponent,
        sx: subtitleSx,
        ...forwardedSubtitleProps
    } = sanitizeSubtitleSlotProps(slotProps?.subtitle)
    const resolvedCloseLabel = normalizeLabel(closeButtonAriaLabel) ?? normalizeLabel(closeLabel) ?? 'Close'

    const handleModalClose: NonNullable<ModalProps['onClose']> = (event, reason) => {
        if (!isBlocked) {
            onClose(event as React.SyntheticEvent, reason)
        }
    }
    const handleCloseButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        if (!isBlocked) {
            onClose(event, 'closeButtonClick')
        }
    }
    const handleHeaderPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        forwardedHeaderProps.onPointerDown?.(event)
        if (!event.defaultPrevented) windowFrame.onMoveStart(event)
    }

    return (
        <Modal
            {...forwardedModalProps}
            open={open}
            onClose={handleModalClose}
            sx={[
                ...(Array.isArray(modalRootSx) ? modalRootSx : [modalRootSx]),
                isBlocked ? blockingModalRootSx : undefined,
            ]}
        >
            <Container
                {...forwardedContainerProps}
                aria-busy={isBlocked ? true : containerAriaBusy}
                aria-describedby={mergeIds(subtitleId, ariaDescribedBy)}
                aria-label={hasTitle ? undefined : resolvedAriaLabel}
                aria-labelledby={titleId}
                aria-modal='true'
                className={className}
                data-pne-modal-container='true'
                data-pne-modal-lines={!hasBody || isAction ? 'none' : undefined}
                data-pne-modal-variant={isAction ? 'action' : undefined}
                data-pne-modal-tone={isAction ? tone : undefined}
                data-pne-modal-movable={movable ? 'true' : undefined}
                data-pne-modal-resizable={resizable ? 'true' : undefined}
                data-pne-modal-action={windowFrame.action ?? undefined}
                role='dialog'
                style={windowFrame.frameStyle}
                tabIndex={isBlocked ? -1 : containerTabIndex}
                sx={[
                    ...(Array.isArray(containerSx) ? containerSx : [containerSx]),
                    ...(Array.isArray(containerSlotSx) ? containerSlotSx : [containerSlotSx]),
                ]}
            >
                <span ref={setContainerAnchorRef} aria-hidden='true' hidden />
                {(isAction ? !hideCloseButton : hasTitle || hasSubtitle || !hideCloseButton) && (
                    <Header
                        {...forwardedHeaderProps}
                        data-pne-modal-header='true'
                        inert={isBlocked ? true : forwardedHeaderProps.inert}
                        onPointerDown={handleHeaderPointerDown}
                    >
                        {!isAction && (
                            <HeaderText>
                                {hasTitle && (
                                    <Typography
                                        {...forwardedTitleProps}
                                        component={titleComponent ?? 'h3'}
                                        id={titleId}
                                        sx={[
                                            getModalTitleSx(forwardedTitleProps.color !== undefined),
                                            ...(Array.isArray(titleSx) ? titleSx : [titleSx]),
                                        ]}
                                    >
                                        {title}
                                    </Typography>
                                )}
                                {hasSubtitle && (
                                    <Typography
                                        {...forwardedSubtitleProps}
                                        component={subtitleComponent ?? 'span'}
                                        id={subtitleId}
                                        sx={[
                                            modalSubtitleSx,
                                            ...(Array.isArray(subtitleSx) ? subtitleSx : [subtitleSx]),
                                        ]}
                                    >
                                        {subtitle}
                                    </Typography>
                                )}
                            </HeaderText>
                        )}
                        {!hideCloseButton && (
                            <IconButton
                                {...forwardedCloseButtonProps}
                                aria-label={resolvedCloseLabel}
                                inert={isBlocked ? true : undefined}
                                disableRipple
                                sx={modalCloseButtonSx}
                                onClick={handleCloseButtonClick}
                                type='button'
                            >
                                <PneCloseIcon />
                            </IconButton>
                        )}
                    </Header>
                )}
                {isAction ? (
                    <Body
                        {...forwardedBodyProps}
                        data-pne-modal-body='true'
                        data-pne-modal-last={actions == null ? 'true' : undefined}
                        inert={isBlocked ? true : forwardedBodyProps.inert}
                    >
                        <ActionSign aria-hidden='true' data-pne-modal-sign='true'>
                            {icon ?? <PneToneGlyph name={tone === 'info' ? 'info' : 'warning'} />}
                        </ActionSign>
                        <ActionText>
                            {hasTitle && (
                                <Typography
                                    {...forwardedTitleProps}
                                    component={titleComponent ?? 'h3'}
                                    id={titleId}
                                    sx={[
                                        getModalTitleSx(forwardedTitleProps.color !== undefined),
                                        ...(Array.isArray(titleSx) ? titleSx : [titleSx]),
                                    ]}
                                >
                                    {title}
                                </Typography>
                            )}
                            {hasSubtitle && (
                                <Typography
                                    {...forwardedSubtitleProps}
                                    component={subtitleComponent ?? 'span'}
                                    id={subtitleId}
                                    sx={[modalSubtitleSx, ...(Array.isArray(subtitleSx) ? subtitleSx : [subtitleSx])]}
                                >
                                    {subtitle}
                                </Typography>
                            )}
                            {hasBody ? <ActionDescription>{children}</ActionDescription> : null}
                        </ActionText>
                    </Body>
                ) : (
                    children != null && (
                        <Body
                            {...forwardedBodyProps}
                            data-pne-modal-body='true'
                            data-pne-modal-last={actions == null ? 'true' : undefined}
                            inert={isBlocked ? true : forwardedBodyProps.inert}
                        >
                            {children}
                        </Body>
                    )
                )}
                {actions != null && (
                    <Footer
                        {...forwardedFooterProps}
                        data-pne-modal-footer='true'
                        inert={isBlocked ? true : forwardedFooterProps.inert}
                    >
                        {actions}
                    </Footer>
                )}
                {resizable && (
                    <ResizeHandle
                        aria-hidden='true'
                        data-pne-modal-resize-handle='true'
                        inert={isBlocked ? true : undefined}
                        onPointerDown={windowFrame.onResizeStart}
                    >
                        <svg fill='none' height='16' viewBox='0 0 16 16' width='16'>
                            <path d='M13 3 3 13M13 7l-6 6' stroke='currentColor' strokeLinecap='round' />
                        </svg>
                    </ResizeHandle>
                )}
                {isBlocked && (
                    <BlockingOverlaySlot {...forwardedBlockingOverlayProps} data-pne-modal-blocking-overlay='true'>
                        {blockingOverlay}
                    </BlockingOverlaySlot>
                )}
            </Container>
        </Modal>
    )
}

export default PneModal

const exposeForwardedRef = <T,>(forwardedRef: React.Ref<T> | undefined, value: T | null): (() => void) | undefined => {
    if (!forwardedRef || value === null) return undefined

    if (typeof forwardedRef === 'function') {
        const cleanup = forwardedRef(value)
        return typeof cleanup === 'function' ? cleanup : () => forwardedRef(null)
    }

    forwardedRef.current = value
    return () => {
        if (forwardedRef.current === value) forwardedRef.current = null
    }
}

const sanitizeFixedElementProps = <Props extends object>(props?: Props): Props => {
    const safeProps: Record<string, unknown> = {...props}
    delete safeProps.as
    delete safeProps.children
    delete safeProps.component
    delete safeProps.dangerouslySetInnerHTML
    return safeProps as Props
}

const sanitizeContainerProps = (
    props: PneModalContainerProps & {sx?: SxProps<Theme>},
): PneModalContainerProps & {sx?: SxProps<Theme>} => {
    const safeProps: Record<string, unknown> = sanitizeFixedElementProps(props)
    delete safeProps['aria-describedby']
    delete safeProps['aria-hidden']
    delete safeProps['aria-label']
    delete safeProps['aria-labelledby']
    delete safeProps['aria-modal']
    delete safeProps.className
    delete safeProps.hidden
    delete safeProps.inert
    delete safeProps.role
    delete safeProps.style
    return safeProps as PneModalContainerProps & {sx?: SxProps<Theme>}
}

const sanitizeCloseButtonProps = (props: PneModalCloseButtonProps): PneModalCloseButtonProps => {
    const safeProps: Record<string, unknown> = sanitizeFixedElementProps(props)
    delete safeProps.href
    delete safeProps.LinkComponent
    delete safeProps.to
    delete safeProps.type
    return safeProps as PneModalCloseButtonProps
}

const headingComponents = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])

const sanitizeTitleSlotProps = (props?: PneModalTitleSlotProps): PneModalTitleSlotProps => {
    const component = (props as {component?: unknown} | undefined)?.component
    const safeProps = sanitizeFixedElementProps(props ?? {}) as PneModalTitleSlotProps
    safeProps.component =
        typeof component === 'string' && headingComponents.has(component)
            ? (component as NonNullable<PneModalTitleSlotProps['component']>)
            : 'h3'
    delete (safeProps as Record<string, unknown>).id
    return safeProps
}

const sanitizeSubtitleSlotProps = (props?: PneModalSubtitleSlotProps): PneModalSubtitleSlotProps => {
    const component = (props as {component?: unknown} | undefined)?.component
    const safeProps = sanitizeFixedElementProps(props ?? {}) as PneModalSubtitleSlotProps
    safeProps.component = component === 'p' || component === 'span' ? component : 'span'
    delete (safeProps as Record<string, unknown>).id
    return safeProps
}

const sanitizeModalRootProps = (props?: PneModalRootProps): PneModalRootProps => ({
    classes: props?.classes,
    className: props?.className,
    container: props?.container,
    disablePortal: props?.disablePortal,
    disableScrollLock: props?.disableScrollLock,
    hideBackdrop: props?.hideBackdrop,
    keepMounted: props?.keepMounted,
    sx: props?.sx,
})

const normalizeLabel = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined
    const normalizedValue = value.trim()
    return normalizedValue.length > 0 ? normalizedValue : undefined
}

const pickDataAttributes = (props: object): PneModalDataAttributes =>
    Object.fromEntries(
        Object.entries(props).filter(([attribute]) => attribute.startsWith('data-')),
    ) as PneModalDataAttributes

const blockingModalRootSx = (theme: Theme) => ({
    zIndex: Math.max(...Object.values(theme.zIndex)) + 1,
})

type BlockingDialogBoundaryState = {
    dialogs: HTMLDivElement[]
    focusHandler: (event: FocusEvent) => void
    inertSnapshots: Map<HTMLElement, boolean>
    observer?: MutationObserver
}

const blockingDialogBoundaryStates = new WeakMap<Document, BlockingDialogBoundaryState>()

const registerBlockingDialog = (dialog: HTMLDivElement): (() => void) => {
    const ownerDocument = dialog.ownerDocument
    let state = blockingDialogBoundaryStates.get(ownerDocument)

    if (!state) {
        state = createBlockingDialogBoundaryState(ownerDocument)
        blockingDialogBoundaryStates.set(ownerDocument, state)
    }

    state.dialogs.push(dialog)
    if (state.dialogs.length === 1) {
        ownerDocument.addEventListener('focusin', state.focusHandler, true)
        state.observer?.observe(ownerDocument.body, {childList: true})
    }
    applyBlockingDialogBoundary(ownerDocument, state)
    focusActiveBlockingDialog(ownerDocument, state, true)

    return () => {
        const dialogIndex = state.dialogs.lastIndexOf(dialog)
        if (dialogIndex >= 0) state.dialogs.splice(dialogIndex, 1)
        applyBlockingDialogBoundary(ownerDocument, state)
        focusActiveBlockingDialog(ownerDocument, state)

        if (state.dialogs.length === 0) {
            ownerDocument.removeEventListener('focusin', state.focusHandler, true)
            state.observer?.disconnect()
            blockingDialogBoundaryStates.delete(ownerDocument)
        }
    }
}

const focusActiveBlockingDialog = (
    ownerDocument: Document,
    state: BlockingDialogBoundaryState,
    force = false,
): void => {
    const activeDialog = getTopmostBlockingDialog(state)
    if (activeDialog && (force || !activeDialog.contains(ownerDocument.activeElement))) {
        activeDialog.focus({preventScroll: true})
    }
}

const createBlockingDialogBoundaryState = (ownerDocument: Document): BlockingDialogBoundaryState => {
    const state: BlockingDialogBoundaryState = {
        dialogs: [],
        inertSnapshots: new Map(),
        focusHandler: event => {
            const activeDialog = getTopmostBlockingDialog(state)
            const target = event.target
            if (activeDialog && target instanceof Node && !activeDialog.contains(target)) {
                event.preventDefault()
                event.stopImmediatePropagation()
                activeDialog.focus({preventScroll: true})
            }
        },
    }
    const MutationObserverConstructor = ownerDocument.defaultView?.MutationObserver
    if (MutationObserverConstructor) {
        state.observer = new MutationObserverConstructor(() => {
            applyBlockingDialogBoundary(ownerDocument, state)
        })
    }
    return state
}

const applyBlockingDialogBoundary = (ownerDocument: Document, state: BlockingDialogBoundaryState): void => {
    state.inertSnapshots.forEach((wasInert, element) => {
        if (wasInert) {
            element.setAttribute('inert', '')
        } else {
            element.removeAttribute('inert')
        }
    })
    state.inertSnapshots.clear()

    state.dialogs = state.dialogs.filter(dialog => dialog.isConnected)
    const activeDialog = getTopmostBlockingDialog(state)
    if (!activeDialog) return

    const modalRoot = activeDialog.closest('.MuiModal-root')
    let modalHost = modalRoot
    while (modalHost?.parentElement && modalHost.parentElement !== ownerDocument.body) {
        modalHost = modalHost.parentElement
    }
    if (modalHost?.parentElement !== ownerDocument.body) modalHost = null

    Array.from(ownerDocument.body.children).forEach(element => {
        if (!(element instanceof HTMLElement) || element === modalHost) return
        state.inertSnapshots.set(element, element.hasAttribute('inert'))
        element.setAttribute('inert', '')
    })
}

const getTopmostBlockingDialog = (state: BlockingDialogBoundaryState): HTMLDivElement | undefined =>
    state.dialogs.reduce<HTMLDivElement | undefined>((topmostDialog, candidateDialog) => {
        if (!candidateDialog.isConnected) return topmostDialog
        if (!topmostDialog?.isConnected) return candidateDialog

        const topmostRoot = topmostDialog.closest('.MuiModal-root') ?? topmostDialog
        const candidateRoot = candidateDialog.closest('.MuiModal-root') ?? candidateDialog
        const documentPosition = topmostRoot.compareDocumentPosition(candidateRoot)
        const following = topmostDialog.ownerDocument.defaultView?.Node.DOCUMENT_POSITION_FOLLOWING ?? 4

        return documentPosition & following ? candidateDialog : topmostDialog
    }, undefined)

const mergeIds = (...values: Array<string | undefined>): string | undefined => {
    const ids = values.flatMap(value => value?.trim().split(/\s+/) ?? []).filter(Boolean)
    return ids.length > 0 ? Array.from(new Set(ids)).join(' ') : undefined
}

const warnAboutMissingAccessibleName = (open: boolean, hasTitle: boolean, ariaLabel: string | undefined) => {
    if (process.env.NODE_ENV !== 'production' && open && !hasTitle && !ariaLabel?.trim()) {
        console.warn('PneModal requires a non-empty title or ariaLabel for its accessible name.')
    }
}

// UI Kit Modal: the window is a 16px-rounded card with 16px around its content, a 1px border and a soft
// shadow. Its parts stand in that padding: the header and the buttons are parted from the body by
// hairlines that keep 8px on each side, so the lines stop short of the window's edges. A window with no
// body draws no hairlines (`data-pne-modal-lines="none"`): two lines with nothing between them part nothing.
// They keep their pixel, so the window does not jump.
//
// UI Kit Action window (`data-pne-modal-variant="action"`): 480px wide; the close cross alone in the header row;
// 24px lower the 56px circle of the tone with its 24px sign, 16px lower the title and the text in the middle,
// 8px apart; 64px lower the buttons at the right. No lines.
const WINDOW_PADDING = 16
const ACTION = '[data-pne-modal-variant="action"] > &'

const Container = styled(PneSurface)(({theme}) => {
    const modal = resolvePneSemanticPalette(theme).modal
    return {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        minWidth: 'min(400px, calc(100vw - 32px))',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: '98%',
        background: modal.fill,
        border: `1px solid ${modal.ring}`,
        borderRadius: '16px',
        boxShadow: modal.shadow,
        color: modal.text,
        padding: `${WINDOW_PADDING}px`,
        // The window takes the focus when it opens; it is the whole surface, so it draws no ring of its own.
        outline: 'none',
        // A movable window is taken by its header: the cursor says so, and a drag selects no text and
        // scrolls no page. The controls of the header keep their own cursor.
        '&[data-pne-modal-movable] > [data-pne-modal-header]': {
            cursor: 'move',
            touchAction: 'none',
            userSelect: 'none',
        },
        '&[data-pne-modal-variant="action"]': {
            minWidth: 0,
            width: 'min(480px, calc(100vw - 32px))',
        },
        ...Object.fromEntries(
            (['info', 'warning', 'danger'] as const).map(tone => [
                `&[data-pne-modal-tone="${tone}"] [data-pne-modal-sign]`,
                {backgroundColor: modal.action[tone].fill, color: modal.action[tone].sign},
            ]),
        ),
    }
})

const Header = styled(PneSurfaceHeader)(({theme}) => ({
    alignItems: 'flex-start',
    borderBottom: `1px solid ${resolvePneSemanticPalette(theme).modal.divider}`,
    gap: '8px',
    padding: '0 0 8px',
    '[data-pne-modal-lines="none"] > &': {
        borderBottomColor: 'transparent',
    },
    [ACTION]: {
        border: 'none',
        justifyContent: 'flex-end',
        padding: 0,
    },
}))

// The title stands 3px lower, on the middle line of the 32px close button.
const HeaderText = styled('div')({
    flex: '1 1 auto',
    minWidth: 0,
    paddingTop: '3px',
})

// The body scrolls across the whole width of the window: the bar stands at its edge, and the focus
// rings of the fields inside keep their room.
const Body = styled(PneSurfaceBody)({
    fontSize: '14px',
    lineHeight: '20px',
    margin: `0 -${WINDOW_PADDING}px`,
    padding: `7px ${WINDOW_PADDING}px 8px`,
    // No buttons under the body: the padding of the window is its lower edge.
    '&[data-pne-modal-last]': {
        paddingBottom: 0,
    },
    [ACTION]: {
        alignItems: 'center',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        paddingBottom: 0,
        paddingTop: '24px',
        textAlign: 'center',
    },
    // An action window without the cross starts with its sign.
    '[data-pne-modal-variant="action"] > :not([data-pne-modal-header]) + &': {
        paddingTop: 0,
    },
})

const ActionSign = styled('span')({
    alignItems: 'center',
    borderRadius: '50%',
    display: 'flex',
    flexShrink: 0,
    height: '56px',
    justifyContent: 'center',
    width: '56px',
    '& > svg': {
        display: 'block',
        height: '24px',
        width: '24px',
    },
})

// The title and the text of an action window; a long value (a key, an id) breaks anywhere instead of being cut.
const ActionText = styled('div')({
    alignSelf: 'stretch',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    overflowWrap: 'anywhere',
})

// UI Kit Helper: 12/16 in the secondary text colour.
const ActionDescription = styled('div')(({theme}) => ({
    color: resolvePneSemanticPalette(theme).modal.subtitle,
    fontSize: '12px',
    lineHeight: '16px',
}))

const Footer = styled(PneSurfaceFooter)(({theme}) => ({
    borderTop: `1px solid ${resolvePneSemanticPalette(theme).modal.divider}`,
    padding: '7px 0 0',
    '[data-pne-modal-lines="none"] > &': {
        borderTopColor: 'transparent',
    },
    [ACTION]: {
        border: 'none',
        paddingTop: '64px',
    },
}))

// UI Kit Text/Heading in a modal: 18/26 SemiBold. A colour the consumer gives stays.
const getModalTitleSx =
    (hasExplicitColor: boolean): SxProps<Theme> =>
    theme => ({
        padding: '0',
        fontWeight: '600',
        fontSize: '18px',
        lineHeight: '26px',
        color: hasExplicitColor ? undefined : resolvePneSemanticPalette(theme).modal.title,
    })

const modalSubtitleSx: SxProps<Theme> = theme => ({
    display: 'block',
    padding: '0',
    fontWeight: '400',
    fontSize: '12px',
    lineHeight: '16px',
    color: resolvePneSemanticPalette(theme).modal.subtitle,
})

// UI Kit Icon action md: a 32px box with the 18px thin cross; hover and press colour only the icon.
const modalCloseButtonSx = pneIconActionSx('medium')

// The grip of a resizable window: two strokes in the lower right corner, inside the rounding of the window.
// It stands in the padding of the window, so it covers neither the body nor the buttons.
const ResizeHandle = styled('span')(({theme}) => ({
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: '16px',
    height: '16px',
    color: resolvePneSemanticPalette(theme).modal.subtitle,
    cursor: 'nwse-resize',
    touchAction: 'none',
    '& svg': {
        display: 'block',
    },
}))

const BlockingOverlaySlot = styled(Box)`
    position: absolute;
    inset: 0;
    z-index: 1;
`
