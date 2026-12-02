import React, {useId, useState} from 'react'
import {FormControl, FormControlLabel, FormHelperText, SxProps} from '@mui/material'
import type {Theme} from '@mui/material/styles'
import {useTranslation} from 'react-i18next'
import {resolvePneSemanticPalette} from '../createTheme'
import {mergeAriaIds} from './PneFieldContext'
import PneSwitch, {type PneSwitchProps, type PneSwitchSize} from './PneSwitch'

export interface PneLabeledSwitchProps extends PneSwitchProps {
    /**
     * The feature name after the switch; it does not change. Without it the switch shows its
     * state, Enabled or Disabled, which follows the value: the field label of the row already
     * names the feature (UI Kit Switcher, ADR-0022).
     */
    label?: React.ReactNode
    /** The description 12/16 under the label. */
    helperText?: React.ReactNode
    containerSx?: SxProps
}

// The track and the part of the hit area after it, per size (see `switchSxBySize` in PneSwitch).
const TRACK_END: Record<PneSwitchSize, number> = {small: 8, medium: 13}
const TRACK_WIDTH: Record<PneSwitchSize, number> = {small: 24, medium: 32}
// UI Kit Switcher/Set: the text is 4px from the 40×24 / 32×24 frame, whose margin after the track is 4.
const LABEL_GAP = 8
const LABEL_LINE = 20

/**
 * UI Kit Switcher/Set: a switch with a text after it. In a form row with a field label the text is
 * the state, Enabled or Disabled; without a field label it is the name of the feature.
 */
export const PneLabeledSwitch = ({
    ref,
    ...props
}: React.PropsWithoutRef<PneLabeledSwitchProps> & {ref?: React.Ref<HTMLSpanElement>}) => {
    const {
        'aria-describedby': ariaDescribedBy,
        label,
        helperText,
        containerSx,
        checked,
        defaultChecked = false,
        onChange,
        size = 'medium',
        ...rest
    } = props
    const {t} = useTranslation()
    const generatedId = useId()
    // An uncontrolled switch keeps its own value here so that the state text can follow it.
    const [ownChecked, setOwnChecked] = useState(defaultChecked)
    const isOn = checked ?? ownChecked
    const hasHelperText = helperText !== undefined && helperText !== null
    const helperTextId = hasHelperText ? `${generatedId}-helper-text` : undefined
    const text =
        label ??
        (isOn
            ? t('pne.switch.enabled', {defaultValue: 'Enabled'})
            : t('pne.switch.disabled', {defaultValue: 'Disabled'}))

    const handleChange: PneSwitchProps['onChange'] = (event, value) => {
        if (checked === undefined) setOwnChecked(value)
        return onChange?.(event, value)
    }

    return (
        <FormControl
            disabled={rest.disabled}
            sx={
                [labeledSwitchSx(size), ...(Array.isArray(containerSx) ? containerSx : [containerSx])] as SxProps<Theme>
            }
        >
            <FormControlLabel
                control={
                    <PneSwitch
                        {...rest}
                        {...(checked === undefined ? {defaultChecked} : {checked})}
                        size={size}
                        onChange={handleChange}
                        aria-describedby={mergeAriaIds(ariaDescribedBy, helperTextId)}
                        ref={ref}
                    />
                }
                label={text}
            />
            {hasHelperText && <FormHelperText id={helperTextId}>{helperText}</FormHelperText>}
        </FormControl>
    )
}

PneLabeledSwitch.displayName = 'PneLabeledSwitch'

const labeledSwitchSx =
    (size: PneSwitchSize): SxProps<Theme> =>
    theme => {
        const {text} = resolvePneSemanticPalette(theme).checkbox
        // The switch itself hangs its hit area out of the layout, so the row starts at the track.
        return {
            '& .MuiFormControlLabel-root': {
                alignItems: 'center',
                marginLeft: 0,
                marginRight: 0,
            },
            '& .MuiFormControlLabel-label': {
                color: text.label,
                fontSize: '14px',
                lineHeight: `${LABEL_LINE}px`,
                marginLeft: `${LABEL_GAP - TRACK_END[size]}px`,
            },
            '& .MuiFormControlLabel-label.Mui-disabled': {
                color: text.disabled,
            },
            '& > .MuiFormHelperText-root': {
                color: text.helper,
                fontSize: '12px',
                lineHeight: '16px',
                margin: 0,
                // Under the label, not under the switch: the frame's 4px before the track, the track, the gap.
                marginLeft: `${4 + TRACK_WIDTH[size] + LABEL_GAP}px`,
            },
            '& > .MuiFormHelperText-root.Mui-disabled': {
                color: text.disabled,
            },
        }
    }
