import {Box, type SxProps, type Theme} from '@mui/material'
import type {SystemStyleObject} from '@mui/system'
import * as React from 'react'
import {resolvePneSemanticPalette} from '../createTheme'
import {PNE_DARK_COLORS, PNE_NEUTRAL_RAMP} from '../themeColors'

import {PneCopyIcon, usePneCopyFeedback} from './PneCopyIcon'

/** A pointer that travels this far with its button held is selecting text, not asking for a copy. */
const SELECTION_DRAG_PX = 3

/** True when the page's text selection touches the element: the click that ended it selected, it did not ask. */
const hasTextSelectionWithin = (element: HTMLElement): boolean => {
    if (typeof window === 'undefined' || typeof window.getSelection !== 'function') return false
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false

    for (let index = 0; index < selection.rangeCount; index += 1) {
        try {
            if (selection.getRangeAt(index).intersectsNode(element)) return true
        } catch {
            // A stale range whose nodes went away between pointerup and click.
        }
    }
    return false
}

const ROOT_SX = (theme: Theme): SystemStyleObject<Theme> => ({
    borderRadius: '2px',
    cursor: 'pointer',
    outline: 'none',
    userSelect: 'text',
    // The copy glyph at rest is the grey of the row actions (Neutral/600), not a faded value: it reads as a control.
    // The pointer gives it the link colour; a done copy keeps the green check of PneCopyIcon.
    '& [data-pne-copy-icon]:not([data-copied])': {
        color: theme.palette.mode === 'dark' ? PNE_DARK_COLORS.textMuted : PNE_NEUTRAL_RAMP[600],
        transition: theme.transitions.create('color', {duration: theme.transitions.duration.shortest}),
    },
    '&:hover [data-pne-copy-icon]:not([data-copied]), &:focus-visible [data-pne-copy-icon]:not([data-copied])': {
        color: resolvePneSemanticPalette(theme).link,
    },
    '&:focus-visible': {
        outline: `2px solid ${theme.palette.primary.main}`,
        outlineOffset: '2px',
    },
})

const FLEX_SX: SystemStyleObject<Theme> = {
    alignItems: 'center',
    display: 'inline-flex',
    gap: '8px',
    maxWidth: '100%',
    minWidth: 0,
    verticalAlign: 'middle',
}

const INLINE_SX: SystemStyleObject<Theme> = {
    display: 'inline',
    '& [data-pne-copy-icon]': {
        marginRight: '4px',
        verticalAlign: '-0.15em',
    },
}

export type PneCopyTextProps = Omit<React.ComponentProps<'span'>, 'children' | 'color' | 'onCopy'> & {
    /** The text that goes to the clipboard. */
    value: string
    /** What the value looks like on the page; the value itself by default. */
    children?: React.ReactNode
    /**
     * A value inside a line of text (an error id in a message): it wraps with the words around it and the icon stays
     * with its first character. Children are not drawn in this mode, only `value`.
     */
    inline?: boolean
    /** Shown when the clipboard refuses the text; a copy that works shows nothing but the check. */
    failureMessage?: string
    /** Called once the text is on the clipboard. */
    onCopy?: () => void
    /** Size of the copy icon, 16 by default. */
    iconSize?: number
    sx?: SxProps<Theme>
}

/**
 * A value copied by a click, the way the fields of the order page are: the copy icon stands before the value and the
 * whole value takes the click (stretch it over the cell in a label and value row), the icon darkens under the
 * pointer, turns into a check for a moment after a copy, and a failed copy raises `failureMessage`. A click that ends
 * a text selection inside the value only selects; Enter and Space copy from the keyboard.
 */
export const PneCopyText = ({
    value,
    children,
    inline = false,
    failureMessage,
    onCopy,
    iconSize = 16,
    sx,
    onClick,
    onKeyDown,
    onKeyUp,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    ...spanProps
}: PneCopyTextProps) => {
    const {copied, copy} = usePneCopyFeedback({failureMessage})
    const pressRef = React.useRef<{x: number; y: number} | null>(null)
    const draggedRef = React.useRef(false)

    const runCopy = () => {
        void copy(value).then(done => {
            if (done) onCopy?.()
        })
    }

    const handleMouseDown = (event: React.MouseEvent<HTMLSpanElement>) => {
        onMouseDown?.(event)
        if (event.button !== 0) return
        pressRef.current = {x: event.clientX, y: event.clientY}
        draggedRef.current = false
    }

    const handleMouseMove = (event: React.MouseEvent<HTMLSpanElement>) => {
        onMouseMove?.(event)
        const start = pressRef.current
        if (!start || (event.buttons & 1) === 0) return
        if (
            Math.abs(event.clientX - start.x) >= SELECTION_DRAG_PX ||
            Math.abs(event.clientY - start.y) >= SELECTION_DRAG_PX
        ) {
            draggedRef.current = true
        }
    }

    const handleMouseUp = (event: React.MouseEvent<HTMLSpanElement>) => {
        onMouseUp?.(event)
        pressRef.current = null
    }

    const handleClick = (event: React.MouseEvent<HTMLSpanElement>) => {
        onClick?.(event)
        // `detail` is 0 for a click the keyboard or a script made: there is no selection to protect then.
        const byPointer = event.detail !== 0
        const selecting = byPointer && (draggedRef.current || hasTextSelectionWithin(event.currentTarget))
        pressRef.current = null
        draggedRef.current = false
        if (event.defaultPrevented || selecting) return
        runCopy()
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || event.target !== event.currentTarget) return
        if (event.key === 'Enter') {
            event.preventDefault()
            runCopy()
        } else if (event.key === ' ') {
            // A button copies on the release of Space; the press must not scroll the page.
            event.preventDefault()
        }
    }

    const handleKeyUp = (event: React.KeyboardEvent<HTMLSpanElement>) => {
        onKeyUp?.(event)
        if (event.defaultPrevented || event.target !== event.currentTarget) return
        if (event.key === ' ') runCopy()
    }

    const icon = <PneCopyIcon copied={copied} size={iconSize} />

    return (
        <Box
            component='span'
            role='button'
            tabIndex={0}
            {...spanProps}
            data-pne-copy-text='true'
            data-copy-state={copied ? 'copied' : 'idle'}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            sx={[ROOT_SX, inline ? INLINE_SX : FLEX_SX, ...(Array.isArray(sx) ? sx : [sx])]}
        >
            {inline ? (
                <Box component='span' data-pne-copy-text-value='true'>
                    <Box component='span' sx={{whiteSpace: 'nowrap'}}>
                        {icon}
                        {value.slice(0, 1)}
                    </Box>
                    {value.slice(1)}
                </Box>
            ) : (
                <>
                    {icon}
                    <Box component='span' data-pne-copy-text-value='true' sx={{minWidth: 0}}>
                        {children ?? value}
                    </Box>
                </>
            )}
        </Box>
    )
}
