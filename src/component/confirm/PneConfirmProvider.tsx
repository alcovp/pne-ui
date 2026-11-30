import React, {createContext, useCallback, use, useEffect, useMemo, useRef, useState} from 'react'
import {Box, Button} from '@mui/material'
import {useTranslation} from 'react-i18next'
import PneModal, {type PneModalTone} from '../PneModal'
import PneModalActions from '../PneModalActions'
import {type AutoTestValue, createAutoTestAttributes} from '../AutoTestAttribute'
import {hasRenderableContent} from '../internal/hasRenderableContent'
import {PneToneGlyph} from '../internal/toneGlyphs'

export type PneConfirmOptions = {
    /** Stable owner identity copied to the portal dialog's Selenium scope. */
    autoTestValue?: AutoTestValue
    title?: string
    message?: React.ReactNode
    confirmLabel?: string
    cancelLabel?: string
    /** Use the destructive/error visual treatment for the confirm action. */
    danger?: boolean
    /** Set to false for acknowledgement flows that intentionally have no cancel action. */
    showCancel?: boolean
    /**
     * The tone of the window (UI Kit Action window): the colour of its sign. By default `danger` for a
     * destructive action, `info` for an acknowledgement without Cancel, `warning` otherwise.
     */
    tone?: PneModalTone
    /** The glyph in the circle instead of the sign of the tone. */
    icon?: React.ReactNode
}

export type PneConfirmDestructiveOptions = Omit<PneConfirmOptions, 'danger' | 'tone'>
export type PneConfirmDeleteOptions = Omit<PneConfirmOptions, 'danger' | 'confirmLabel' | 'tone'>
export type PneConfirmDeleteDefaultOptions = Omit<PneConfirmOptions, 'message' | 'danger' | 'tone'>

export type PneConfirmProviderProps = {
    children: React.ReactNode
    defaultOptions?: Partial<Omit<PneConfirmOptions, 'message'>>
    deleteOptions?: PneConfirmDeleteDefaultOptions
}

type PendingConfirm = {
    requestId: number
    autoTestValue?: AutoTestValue
    title: string
    message?: React.ReactNode
    confirmLabel: string
    cancelLabel: string
    danger: boolean
    showCancel: boolean
    tone: PneModalTone
    icon?: React.ReactNode
    resolve: (accepted: boolean) => void
}

export type PneConfirmContextValue = {
    confirm: (options?: PneConfirmOptions) => Promise<boolean>
    confirmDestructive: (options?: PneConfirmDestructiveOptions) => Promise<boolean>
    confirmDelete: (options?: PneConfirmDeleteOptions) => Promise<boolean>
}

const PneConfirmContext = createContext<PneConfirmContextValue | null>(null)

const MISSING_PROVIDER_ERROR = 'usePneConfirm must be used within <PneConfirmProvider>'
const normalizeTitle = (title?: string): string | undefined => {
    if (!title) return undefined
    return title.trim().length > 0 ? title : undefined
}

export const PneConfirmProvider = ({children, defaultOptions, deleteOptions}: PneConfirmProviderProps) => {
    const {t} = useTranslation()
    const queueRef = useRef<PendingConfirm[]>([])
    const currentRef = useRef<PendingConfirm | null>(null)
    const requestIdRef = useRef(0)
    const [current, setCurrent] = useState<PendingConfirm | null>(null)

    const fallbackStrings = useMemo(
        () => ({
            title: t('pne.confirm.title', {defaultValue: 'Confirm action'}),
            confirmLabel: t('pne.confirm.confirm', {defaultValue: 'Yes'}),
            cancelLabel: t('pne.confirm.cancel', {defaultValue: 'Cancel'}),
            deleteLabel: t('pne.confirm.delete', {defaultValue: 'Delete'}),
        }),
        [t],
    )

    const showNext = useCallback(() => {
        const next = queueRef.current.shift() ?? null
        currentRef.current = next
        setCurrent(next)
    }, [])

    const settle = useCallback(
        (pending: PendingConfirm | null, accepted: boolean) => {
            if (!pending || currentRef.current !== pending) return
            pending.resolve(accepted)
            showNext()
        },
        [showNext],
    )

    const confirm = useCallback(
        (options: PneConfirmOptions = {}) =>
            new Promise<boolean>(resolve => {
                const danger = options.danger ?? defaultOptions?.danger ?? false
                const showCancel = options.showCancel ?? defaultOptions?.showCancel ?? true
                const pending: PendingConfirm = {
                    requestId: ++requestIdRef.current,
                    autoTestValue: options.autoTestValue ?? defaultOptions?.autoTestValue,
                    title:
                        normalizeTitle(options.title) ?? normalizeTitle(defaultOptions?.title) ?? fallbackStrings.title,
                    message: options.message,
                    confirmLabel: options.confirmLabel ?? defaultOptions?.confirmLabel ?? fallbackStrings.confirmLabel,
                    cancelLabel: options.cancelLabel ?? defaultOptions?.cancelLabel ?? fallbackStrings.cancelLabel,
                    danger,
                    showCancel,
                    tone:
                        options.tone ??
                        (danger ? 'danger' : (defaultOptions?.tone ?? (showCancel ? 'warning' : 'info'))),
                    icon: options.icon ?? defaultOptions?.icon,
                    resolve,
                }

                if (currentRef.current) {
                    queueRef.current.push(pending)
                    return
                }

                currentRef.current = pending
                setCurrent(pending)
            }),
        [
            defaultOptions?.autoTestValue,
            defaultOptions?.cancelLabel,
            defaultOptions?.confirmLabel,
            defaultOptions?.danger,
            defaultOptions?.icon,
            defaultOptions?.showCancel,
            defaultOptions?.title,
            defaultOptions?.tone,
            fallbackStrings.cancelLabel,
            fallbackStrings.confirmLabel,
            fallbackStrings.title,
        ],
    )

    const confirmDestructive = useCallback(
        (options: PneConfirmDestructiveOptions = {}) => confirm({...options, danger: true}),
        [confirm],
    )

    const confirmDelete = useCallback(
        (options: PneConfirmDeleteOptions = {}) =>
            confirm({
                autoTestValue: options.autoTestValue,
                title: normalizeTitle(options.title) ?? normalizeTitle(deleteOptions?.title),
                message: options.message,
                confirmLabel: deleteOptions?.confirmLabel ?? fallbackStrings.deleteLabel,
                cancelLabel: options.cancelLabel ?? deleteOptions?.cancelLabel,
                danger: true,
                showCancel: options.showCancel ?? deleteOptions?.showCancel,
                // A removal shows the bin; any other destructive step keeps the warning sign.
                icon: options.icon ?? deleteOptions?.icon ?? <PneToneGlyph name='trash' />,
            }),
        [
            confirm,
            deleteOptions?.cancelLabel,
            deleteOptions?.confirmLabel,
            deleteOptions?.icon,
            deleteOptions?.showCancel,
            deleteOptions?.title,
            fallbackStrings.deleteLabel,
        ],
    )

    useEffect(
        () => () => {
            currentRef.current?.resolve(false)
            queueRef.current.forEach(pending => pending.resolve(false))
            queueRef.current = []
            currentRef.current = null
        },
        [],
    )

    const contextValue = useMemo<PneConfirmContextValue>(
        () => ({confirm, confirmDestructive, confirmDelete}),
        [confirm, confirmDelete, confirmDestructive],
    )

    return (
        <PneConfirmContext value={contextValue}>
            {children}
            <PneModal
                actions={
                    <PneModalActions
                        secondary={
                            current?.showCancel ? (
                                <Button
                                    size='medium'
                                    key={`confirm-cancel-${current.requestId}`}
                                    {...createAutoTestAttributes('alert.button.cancel')}
                                    variant='soft'
                                    onClick={() => settle(current, false)}
                                >
                                    {current.cancelLabel}
                                </Button>
                            ) : undefined
                        }
                        primary={
                            <Button
                                size='medium'
                                key={`confirm-submit-${current?.requestId ?? 'closed'}`}
                                {...createAutoTestAttributes('alert.button.submit')}
                                variant='contained'
                                color={current?.danger ? 'error' : 'primary'}
                                onClick={() => settle(current, true)}
                            >
                                {current?.confirmLabel}
                            </Button>
                        }
                    />
                }
                closeLabel={current?.cancelLabel ?? fallbackStrings.cancelLabel}
                icon={current?.icon}
                open={Boolean(current)}
                onClose={() => settle(current, false)}
                slotProps={{
                    closeButton: createAutoTestAttributes('alert.button.close'),
                    container: createAutoTestAttributes('alert.container', current?.autoTestValue),
                }}
                title={current?.title ?? fallbackStrings.title}
                tone={current?.tone}
                variant='action'
            >
                {current && hasRenderableContent(current.message) ? (
                    <Box {...createAutoTestAttributes('alert.message')}>{current.message}</Box>
                ) : null}
            </PneModal>
        </PneConfirmContext>
    )
}

export const usePneConfirm = (): PneConfirmContextValue => {
    const context = use(PneConfirmContext)
    if (!context) {
        throw new Error(MISSING_PROVIDER_ERROR)
    }
    return context
}

/**
 * Library-internal variant for components that must keep working without a provider:
 * returns `null` instead of throwing. Not part of the public barrel.
 */
export const useOptionalPneConfirm = (): PneConfirmContextValue | null => use(PneConfirmContext)

export default PneConfirmProvider
