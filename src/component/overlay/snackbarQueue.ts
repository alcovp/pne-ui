import {create} from 'zustand'
import type {OverlayState, SnackbarOptions} from './types'
import {reportMissingOverlayHost} from './overlayRuntime'

/*
 * The queue of snackbars: the store and the plain ways to add to it. It renders nothing and imports no component,
 * so a component of the library (the copy icon) can raise a message without importing the error content that
 * itself uses that component (overlayStore adds the structured error on top of this module).
 */

export const defaultAutoHideMs = 5000

export const makeId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
    }
    return `snackbar-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const useOverlayStore = create<OverlayState>(set => ({
    snackbars: [],
    enqueueSnackbar: snackbar =>
        set(state => {
            const id = snackbar.id ?? makeId()
            if (state.snackbars.some(current => current.id === id)) {
                return state
            }

            const hasExplicitAutoHideMs = Object.prototype.hasOwnProperty.call(snackbar, 'autoHideMs')
            const variant = snackbar.variant ?? 'info'

            return {
                snackbars: [
                    ...state.snackbars,
                    {
                        ...snackbar,
                        id,
                        variant,
                        autoHideMs: hasExplicitAutoHideMs
                            ? snackbar.autoHideMs
                            : variant === 'error'
                              ? undefined
                              : defaultAutoHideMs,
                    },
                ],
            }
        }),
    removeSnackbar: id => set(state => ({snackbars: state.snackbars.filter(snack => snack.id !== id)})),
    clearSnackbars: () => set({snackbars: []}),
}))

/** Shows an error snackbar that auto-hides after the standard 5000 ms transient timeout. */
export const showTransientError = (snackbar: Omit<SnackbarOptions, 'variant' | 'autoHideMs'>) => {
    reportMissingOverlayHost('showTransientError')
    useOverlayStore.getState().enqueueSnackbar({
        ...snackbar,
        variant: 'error',
        autoHideMs: defaultAutoHideMs,
    })
}
