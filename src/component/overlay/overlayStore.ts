import React from 'react'
import type {SxProps, Theme} from '@mui/material/styles'
import {resolvePneSemanticPalette} from '../../createTheme'
import {Button} from '@mui/material'
import type {ErrorSnackbarOptions, SnackbarOptions, SnackbarVariant, UndoSnackbarOptions} from './types'
import {reportMissingOverlayHost} from './overlayRuntime'
import {normalizePaynetError} from './paynetError'
import {PaynetErrorContent} from './PaynetErrorContent'
import {makeId, showTransientError, useOverlayStore} from './snackbarQueue'

export {useOverlayStore} from './snackbarQueue'

// The label of a toast's action reads as the primary text on the soft fill, whatever the skin.
const toastActionSx: SxProps<Theme> = theme => ({
    color: resolvePneSemanticPalette(theme).toast.title,
})

const showWithVariant = (variant: SnackbarVariant) => (snackbar: Omit<SnackbarOptions, 'variant'>) => {
    reportMissingOverlayHost(`show${variant.charAt(0).toUpperCase()}${variant.slice(1)}`)
    useOverlayStore.getState().enqueueSnackbar({...snackbar, variant})
}

const showError = (snackbar: ErrorSnackbarOptions): void => {
    if ('error' in snackbar) {
        const {error, ...options} = snackbar
        void normalizePaynetError(error).then(normalized => {
            if (!normalized) return

            reportMissingOverlayHost('showError')
            useOverlayStore.getState().enqueueSnackbar({
                ...options,
                id: options.id ?? normalized.notificationId,
                message: React.createElement(PaynetErrorContent, {error: normalized}),
                variant: 'error',
            })
        })
        return
    }

    reportMissingOverlayHost('showError')
    useOverlayStore.getState().enqueueSnackbar({...snackbar, variant: 'error'})
}

export const overlayActions = {
    showSnackbar: (snackbar: SnackbarOptions) => {
        reportMissingOverlayHost('showSnackbar')
        useOverlayStore.getState().enqueueSnackbar(snackbar)
    },
    showSuccess: showWithVariant('success'),
    showError,
    showTransientError,
    showWarning: showWithVariant('warning'),
    showInfo: showWithVariant('info'),
    /**
     * Shows an info snackbar with a built-in undo button and returns the snackbar id.
     * By default it behaves like other non-error snackbars and auto-hides after 5000 ms unless `autoHideMs` is overridden.
     */
    showUndoSnackbar: ({undoLabel = 'Undo', onUndo, ...snackbar}: UndoSnackbarOptions) => {
        const id = snackbar.id ?? makeId()
        reportMissingOverlayHost('showUndoSnackbar')

        useOverlayStore.getState().enqueueSnackbar({
            ...snackbar,
            id,
            action: React.createElement(
                Button,
                {
                    // UI Kit Toast: a soft small button whose label reads as the primary text.
                    variant: 'soft',
                    size: 'small',
                    onClick: () => {
                        useOverlayStore.getState().removeSnackbar(id)
                        onUndo()
                    },
                    sx: toastActionSx,
                },
                undoLabel,
            ),
        })

        return id
    },
    removeSnackbar: (id: string) => useOverlayStore.getState().removeSnackbar(id),
    clearSnackbars: () => useOverlayStore.getState().clearSnackbars(),
}
