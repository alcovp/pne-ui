import React, {useCallback, useMemo} from 'react'
import {Checkbox, CheckboxProps} from '@mui/material'
import type {CheckboxOwnerState} from '@mui/material/Checkbox'
import {useDefaultProps} from '@mui/material/DefaultPropsProvider'
import {useTheme} from '@mui/material/styles'
import type {SxProps, Theme} from '@mui/material/styles'
import DefaultPropsProvider from '@mui/system/DefaultPropsProvider'
import type {PneCheckboxPalette, PneCheckboxState} from '../checkboxPalette'
import {resolvePneSemanticPalette} from '../createTheme'
import {usePneFieldControlProps} from './PneFieldContext'
import {composeToggleInputSlotProps, moveAriaPropsToInput} from './PneToggleInput'

export type PneCheckboxSize = NonNullable<CheckboxProps['size']>

export interface PneCheckboxProps extends CheckboxProps {
    inputRef?: React.Ref<HTMLInputElement>
    /** A state pinned for specimens; product code never sets it. */
    'data-pne-state'?: 'hover' | 'pressed' | 'focus'
}

type CheckboxInputSlotProps = NonNullable<NonNullable<CheckboxProps['slotProps']>['input']>

export const PneCheckbox = ({
    ref,
    ...props
}: React.PropsWithoutRef<PneCheckboxProps> & {ref?: React.Ref<HTMLSpanElement>}) => {
    const propsWithDefaultSize: PneCheckboxProps = props.size === undefined ? {...props, size: 'small'} : props
    const theme = useTheme()
    const consumerInputSlotProps = props.slotProps?.input
    const defaultInputSlotProps = theme.components?.MuiCheckbox?.defaultProps?.slotProps?.input
    const themedProps = useDefaultProps({
        name: 'MuiCheckbox',
        props: {
            ...propsWithDefaultSize,
            slotProps: {
                ...propsWithDefaultSize.slotProps,
                // Compose the input slot ourselves. MUI otherwise discards a
                // functional slot when a theme object default is present.
                input: {},
            },
        },
    })
    const componentsWithoutCheckboxDefaults = useComponentsWithoutCheckboxDefaults()
    const {
        checkedIcon,
        'data-pne-state': pinnedState,
        disabled,
        // The box shows hover, press and focus itself (UI Kit); an explicit false brings MUI's back.
        disableRipple = true,
        icon,
        id,
        indeterminate = false,
        indeterminateIcon,
        inputRef,
        readOnly = false,
        required,
        sx,
        size = 'small',
        slotProps,
        ...rest
    } = themedProps
    const {inputAriaProps, rootProps} = moveAriaPropsToInput(rest)
    const controlProps = usePneFieldControlProps({
        ariaDescribedBy: inputAriaProps['aria-describedby'],
        disabled: props.disabled,
        id: props.id,
        required: props.required,
    })
    const setNativeInput = useCallback(
        (input: HTMLInputElement | null) => {
            if (input) {
                input.indeterminate = indeterminate
            }
        },
        [indeterminate],
    )
    const inputSlotProps = composeToggleInputSlotProps<CheckboxOwnerState>(
        [defaultInputSlotProps, consumerInputSlotProps],
        {
            controlId: controlProps.id ?? id,
            describedBy: controlProps.ariaDescribedBy,
            forceDisabled: controlProps.disabled === true || disabled === true,
            forceInvalid: controlProps.error,
            forceRequired: controlProps.ariaRequired,
            inputAriaProps,
            inputRef,
            indeterminate,
            internalInputRef: setNativeInput,
            labelId: controlProps.labelId,
            mergeClassNameAndStyle: theme.components?.mergeClassNameAndStyle,
            readOnly,
        },
    ) as CheckboxInputSlotProps
    // The error look follows the field error and an explicit aria-invalid alike.
    const invalid = controlProps.error === true || isAriaInvalid(inputAriaProps['aria-invalid'])

    const _sx: SxProps<Theme> = [checkboxSx, {padding: HIT_PADDING[size]}, ...(Array.isArray(sx) ? sx : [sx])]
    // MUI still declares Checkbox's forwarded ref as a button even though
    // SwitchBase renders its root as a span. Keep that mismatch inside PNE.
    const muiRootRef = ref as React.Ref<HTMLButtonElement>

    return (
        <DefaultPropsProvider value={componentsWithoutCheckboxDefaults}>
            <Checkbox
                {...rootProps}
                checkedIcon={checkedIcon ?? <PneCheckboxBox value='on' />}
                data-pne-error={invalid || undefined}
                data-pne-readonly={readOnly || undefined}
                data-pne-state={pinnedState}
                disableRipple={disableRipple}
                disabled={controlProps.disabled ?? disabled}
                icon={icon ?? <PneCheckboxBox value='off' />}
                id={controlProps.id ?? id}
                indeterminate={indeterminate}
                indeterminateIcon={indeterminateIcon ?? <PneCheckboxBox value='indeterminate' />}
                readOnly={readOnly}
                ref={muiRootRef}
                required={controlProps.required ?? required}
                size={size}
                slotProps={{
                    ...slotProps,
                    input: inputSlotProps,
                }}
                sx={_sx}
            />
        </DefaultPropsProvider>
    )
}

PneCheckbox.displayName = 'PneCheckbox'

const isAriaInvalid = (value: React.AriaAttributes['aria-invalid']): boolean => value === true || value === 'true'

const useComponentsWithoutCheckboxDefaults = () => {
    const theme = useTheme()

    return useMemo(() => {
        const components = theme.components
        const checkboxConfig = components?.MuiCheckbox

        if (!checkboxConfig?.defaultProps) {
            return components ?? {}
        }

        const checkboxConfigWithoutDefaults = {...checkboxConfig}
        Reflect.deleteProperty(checkboxConfigWithoutDefaults, 'defaultProps')

        return {
            ...components,
            MuiCheckbox:
                Object.keys(checkboxConfigWithoutDefaults).length > 0 ? checkboxConfigWithoutDefaults : undefined,
        }
    }, [theme.components])
}

type CheckboxBoxValue = 'off' | 'on' | 'indeterminate'

// MUI's hit area around the 20px frame: 38 · 42 · 46 px, as before the frame was 20 at every size. A plain
// root rule before the consumer's sx, so `sx={{padding: 0}}` still wins.
const HIT_PADDING: Record<PneCheckboxSize, string> = {small: '9px', medium: '11px', large: '13px'}

/** The frame of the box: 20×20 at every size, as in Figma. */
const FRAME = 20

// UI Kit Checkbox: the Ic/Checkbox glyph (16 units: a 12-unit square with a radius of 2, the check and the
// bar) drawn 14 · 16 · 18px in the middle of the 20px frame, so the square is 10.5 · 12 · 13.5 between the
// centre lines of its ring. The ring and the mark are as thick as the glyph's stroke at that size.
const GLYPH: Record<PneCheckboxSize, {size: number; stroke: number}> = {
    small: {size: 14, stroke: 1.333},
    medium: {size: 16, stroke: 1.5},
    large: {size: 18, stroke: 1.6},
}

/**
 * The box MUI renders as `icon`, `checkedIcon` or `indeterminateIcon`. MUI hands it the checkbox
 * size as `fontSize`; the colours come from the root's rules.
 */
const PneCheckboxBox = ({fontSize, value}: {fontSize?: string; value: CheckboxBoxValue}) => {
    const glyph = GLYPH[fontSize as PneCheckboxSize] ?? GLYPH.medium
    const scale = glyph.size / 16
    const offset = (FRAME - glyph.size) / 2

    return (
        <svg
            aria-hidden
            className={`PneCheckbox-box PneCheckbox-${value === 'off' ? 'off' : 'on'}`}
            height={FRAME}
            viewBox={`0 0 ${FRAME} ${FRAME}`}
            width={FRAME}
        >
            <g transform={`translate(${offset} ${offset}) scale(${scale})`}>
                <rect
                    className='PneCheckbox-square'
                    height={12}
                    rx={2}
                    strokeWidth={glyph.stroke}
                    width={12}
                    x={2}
                    y={2}
                />
                {value === 'off' ? null : (
                    <path
                        className='PneCheckbox-mark'
                        d={value === 'on' ? 'M5.33 8 L7.33 10 L10.67 6' : 'M5.75 8 H10.25'}
                        fill='none'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={value === 'on' ? glyph.stroke : 1.5}
                    />
                )}
            </g>
        </svg>
    )
}

/**
 * Colours of one state as custom properties on the root; the box rules read them. The root colour
 * is the ring of an off box and the fill of an on one, so a `color` override recolours the box as
 * it did MUI's icons.
 */
const stateColors = (palette: PneCheckboxPalette, state: PneCheckboxState): Record<string, string> => {
    const off = palette.off[state]
    const on = palette.on[state]
    return {
        '--pne-checkbox-off-fill': off.fill,
        '--pne-checkbox-off-ring': off.ring,
        '--pne-checkbox-on-fill': on.fill,
        '--pne-checkbox-on-ring': on.ring === 'transparent' ? 'currentColor' : on.ring,
        '--pne-checkbox-mark': on.mark,
    }
}

// Hover and press change nothing on an inert or invalid box: the error look stays (UI Kit).
const INTERACTIVE_ROOT = '&:not(.Mui-disabled):not([data-pne-readonly]):not([data-pne-error])'

// Geometry lives in the box itself (it gets the size from MUI); the rules here are colours only.
// One rule per state keeps the style small: tables render a checkbox in every row.
const checkboxSx: SxProps<Theme> = theme => {
    const pne = resolvePneSemanticPalette(theme)
    const colors = pne.checkbox
    const focusRing = `0 0 0 2px ${theme.palette.background.default}, 0 0 0 4px ${pne.focusRing}`

    return {
        // MUI's hit area stays as it was: 38 · 42 · 46 around the 20px frame of the small · medium · large box,
        // so a table row or a list keeps its height (HIT_PADDING, set per size before the consumer's sx).
        // As wide as its hit area: a column that stretches its children (PneField, a form) would make the
        // root as wide as the column and stand the box in its middle.
        width: 'fit-content',
        transition: 'color 120ms linear',
        color: 'var(--pne-checkbox-off-ring)',
        // Later states win: default, hover, pressed, error, read-only, disabled.
        ...stateColors(colors, 'default'),
        [`${INTERACTIVE_ROOT}:hover`]: stateColors(colors, 'hover'),
        '&[data-pne-state="hover"]': stateColors(colors, 'hover'),
        [`${INTERACTIVE_ROOT}:active`]: stateColors(colors, 'pressed'),
        '&[data-pne-state="pressed"]': stateColors(colors, 'pressed'),
        '&[data-pne-error]': stateColors(colors, 'error'),
        '&[data-pne-readonly]': {...stateColors(colors, 'readOnly'), cursor: 'default'},
        // MUI greys a disabled root; the variables take over, and the on colour below still wins.
        '&.Mui-disabled': {...stateColors(colors, 'disabled'), color: 'var(--pne-checkbox-off-ring)'},
        '&.Mui-checked, &.MuiCheckbox-indeterminate': {color: 'var(--pne-checkbox-on-fill)'},
        '& .PneCheckbox-box': {
            borderRadius: '4px',
            display: 'block',
            flexShrink: 0,
        },
        '& .PneCheckbox-square': {
            transition: 'fill 120ms linear, stroke 120ms linear',
        },
        '& .PneCheckbox-off .PneCheckbox-square': {
            fill: 'var(--pne-checkbox-off-fill)',
            stroke: 'currentColor',
        },
        '& .PneCheckbox-on .PneCheckbox-square': {
            fill: 'currentColor',
            stroke: 'var(--pne-checkbox-on-ring)',
        },
        '& .PneCheckbox-on .PneCheckbox-mark': {
            stroke: 'var(--pne-checkbox-mark)',
        },
        '&.Mui-focusVisible .PneCheckbox-box, &[data-pne-state="focus"] .PneCheckbox-box': {
            boxShadow: focusRing,
        },
        '@media (prefers-reduced-motion: reduce)': {
            transition: 'none',
            '& .PneCheckbox-square': {
                transition: 'none',
            },
        },
    }
}
