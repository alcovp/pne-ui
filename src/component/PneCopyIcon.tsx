import {Box, type SxProps, type Theme} from '@mui/material'
import * as React from 'react'

import {copyTextToClipboard} from './copyTextToClipboard'
import {overlayActions} from './overlay/overlayStore'

/** How long the copy icon stays a check mark after a copy. */
export const PNE_COPY_FEEDBACK_MS = 1500
const POP_MS = 220
const SETTLE_MS = 180
const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

// The check of the order page: #2BA55D in the light theme, the theme's light success green in the dark one.
const successColor = (theme: Theme) => (theme.palette.mode === 'light' ? '#2BA55D' : theme.palette.success.light)

/** The UI Kit copy glyph: two cards, the one behind at 40%. */
const CopyGlyph = ({size}: {size: number}) => (
    <svg width={size} height={size} viewBox='0 0 16 16' fill='none' aria-hidden='true'>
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

const CheckGlyph = ({size}: {size: number}) => (
    <svg width={size} height={size} viewBox='0 0 16 16' aria-hidden='true'>
        <path
            fillRule='evenodd'
            clipRule='evenodd'
            d='M15.74 2.67347L5.74002 13.6735C5.55606 13.8758 5.29726 13.994 5.02386 14.0005C4.75047 14.007 4.48634 13.9013 4.29297 13.7079L0.292969 9.7079L1.70718 8.29369L4.9656 11.5521L14.2601 1.32812L15.74 2.67347Z'
            fill='currentColor'
        />
    </svg>
)

export type PneCopyIconProps = Omit<React.ComponentPropsWithoutRef<'span'>, 'color'> & {
    /** The check mark instead of the copy glyph, as long as `usePneCopyFeedback` reports a copy. */
    copied?: boolean
    /** Colour of the copy glyph; the check is the success green. By default the colour of the text around. */
    color?: string
    size?: number
    sx?: SxProps<Theme>
}

/**
 * The copy icon that answers a copy in place, instead of a snackbar: it turns into a check that pops in, and turns
 * back with a shorter settle when the time is up (the motion of the order page). Only transform moves, so a paused
 * animation never leaves the slot empty; one glyph is mounted at a time.
 */
export const PneCopyIcon = ({
    copied = false,
    color = 'currentColor',
    size = 16,
    sx,
    ...spanProps
}: PneCopyIconProps) => {
    const [settling, setSettling] = React.useState(false)
    const previousRef = React.useRef(copied)

    React.useEffect(() => {
        const reverted = previousRef.current && !copied
        previousRef.current = copied
        if (!reverted) {
            return
        }
        setSettling(true)
        const timeout = setTimeout(() => setSettling(false), SETTLE_MS)
        return () => clearTimeout(timeout)
    }, [copied])

    return (
        <Box
            component='span'
            {...spanProps}
            data-pne-copy-icon='true'
            data-copied={copied ? 'true' : undefined}
            data-settling={!copied && settling ? 'true' : undefined}
            sx={[
                theme => ({
                    alignItems: 'center',
                    color,
                    display: 'inline-flex',
                    flexShrink: 0,
                    height: size,
                    justifyContent: 'center',
                    width: size,
                    ...(copied
                        ? {
                              animation: `pneCopyIconPop ${POP_MS}ms ease-out`,
                              color: successColor(theme),
                              '@keyframes pneCopyIconPop': {
                                  '0%': {transform: 'scale(0.6)'},
                                  '60%': {transform: 'scale(1.15)'},
                                  '100%': {transform: 'scale(1)'},
                              },
                              [REDUCED_MOTION]: {animation: 'none'},
                          }
                        : settling
                          ? {
                                animation: `pneCopyIconSettle ${SETTLE_MS}ms ease-out`,
                                '@keyframes pneCopyIconSettle': {
                                    '0%': {transform: 'scale(0.85)'},
                                    '100%': {transform: 'scale(1)'},
                                },
                                [REDUCED_MOTION]: {animation: 'none'},
                            }
                          : {}),
                }),
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
        >
            {copied ? <CheckGlyph size={size} /> : <CopyGlyph size={size} />}
        </Box>
    )
}

export type PneCopyFeedbackOptions = {
    /** Shown when the clipboard refuses the text; a copy that works shows nothing but the check. */
    failureMessage?: string
}

export type PneCopyFeedback = {
    /** True for `PNE_COPY_FEEDBACK_MS` after a copy: the state of `PneCopyIcon`. */
    copied: boolean
    /** Puts the text on the clipboard; true when it got there. */
    copy: (text: string) => Promise<boolean>
}

/** Copies on demand and keeps `copied` up for a moment, for a `PneCopyIcon` next to what was copied. */
export const usePneCopyFeedback = ({failureMessage}: PneCopyFeedbackOptions = {}): PneCopyFeedback => {
    const [copied, setCopied] = React.useState(false)
    const resetTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const mountedRef = React.useRef(true)
    React.useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
            clearTimeout(resetTimeoutRef.current)
        }
    }, [])

    const copy = React.useCallback(
        async (text: string) => {
            const done = await copyTextToClipboard(text)
            // The clipboard may answer after the place was closed: nothing is left to show it then.
            if (!mountedRef.current) {
                return done
            }
            if (!done) {
                if (failureMessage) {
                    overlayActions.showTransientError({message: failureMessage})
                }
                return false
            }
            clearTimeout(resetTimeoutRef.current)
            setCopied(true)
            resetTimeoutRef.current = setTimeout(() => setCopied(false), PNE_COPY_FEEDBACK_MS)
            return true
        },
        [failureMessage],
    )

    return {copied, copy}
}
