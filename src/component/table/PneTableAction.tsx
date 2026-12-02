import React from 'react'
import {IconButton, IconButtonProps} from '@mui/material'
import PneTooltip from '../PneTooltip'
import type {SxProps, Theme} from '@mui/material/styles'
import {resolvePneSemanticPalette} from '../../createTheme'

export type PneTableActionTone = 'neutral' | 'danger'

export type PneTableActionProps = Omit<IconButtonProps, 'color' | 'edge' | 'size'> & {
    /** `danger` is the red tone of a removal. */
    tone?: PneTableActionTone
    /** Hint shown on hover and keyboard focus, also over a disabled action. */
    tooltip?: React.ReactNode
}

/**
 * UI Kit Button Tertiary sm, icon only (Cell: Actions): a 24px button on the sunken fill with a 16px icon;
 * the pointer and a press change the icon, a press darkens the fill too. `danger` is the red tone of a
 * removal. The focus ring stands inside the button, so the shell of the cell never clips it.
 */
const actionSx =
    (tone: PneTableActionTone): SxProps<Theme> =>
    theme => {
        const pne = resolvePneSemanticPalette(theme)
        const colors = tone === 'danger' ? pne.button.textDanger : pne.button.text
        return {
            backgroundColor: colors.default.fill,
            borderRadius: '4px',
            color: colors.default.text,
            flex: '0 0 auto',
            height: '24px',
            padding: 0,
            transition: 'background-color 120ms linear, color 120ms linear',
            width: '24px',
            '& .MuiSvgIcon-root': {fontSize: '16px', height: '16px', width: '16px'},
            '&:hover': {backgroundColor: colors.hover.fill, color: colors.hover.text},
            '&:active': {backgroundColor: colors.pressed.fill, color: colors.pressed.text},
            '&.Mui-disabled': {backgroundColor: colors.disabled.fill, color: colors.disabled.text},
            '&.Mui-focusVisible': {outline: `2px solid ${pne.focusRing}`, outlineOffset: '-2px'},
        }
    }

/**
 * One action of a row inside `PneTableActionsCell` (UI Kit Cell: Actions — Button Tertiary sm, icon only):
 * a 24px button with a 16px icon on the sunken fill. The icon is the child, as with an icon button.
 */
const PneTableAction = ({
    ref,
    ...props
}: React.PropsWithoutRef<PneTableActionProps> & {ref?: React.Ref<HTMLButtonElement>}) => {
    const {children, onClick, sx, tone = 'neutral', tooltip, ...rest} = props

    const button = (
        <IconButton
            data-pne-tone={tone}
            disableRipple
            {...rest}
            onClick={event => {
                // The row may be clickable itself; the action belongs to the button.
                event.stopPropagation()
                onClick?.(event)
            }}
            ref={ref}
            sx={[actionSx(tone), ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>}
            type='button'
        >
            {children}
        </IconButton>
    )

    if (tooltip === undefined || tooltip === null || typeof tooltip === 'boolean' || tooltip === '') {
        return button
    }

    return (
        <PneTooltip enterDelay={300} enterNextDelay={300} title={tooltip}>
            {/* A disabled button takes no pointer events: the wrapper hears the pointer for it. */}
            <span style={{display: 'inline-flex', flexShrink: 0}}>{button}</span>
        </PneTooltip>
    )
}

PneTableAction.displayName = 'PneTableAction'

export default PneTableAction
