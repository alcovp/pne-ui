import * as React from 'react'

import {
    PneCheckbox,
    type PneCheckboxProps,
    PneLabeledCheckbox,
    type PneLabeledCheckboxProps,
    PneLabeledSwitch,
    type PneLabeledSwitchProps,
    PneSwitch,
    type PneSwitchChangeHandler,
    type PneSwitchProps,
} from 'pne-ui'

const rootRef = React.createRef<HTMLSpanElement>()
const inputRef = React.createRef<HTMLInputElement>()
const invalidRootRef = React.createRef<SVGSVGElement>()
const invalidInputRef = React.createRef<HTMLDivElement>()

const checkboxProps: PneCheckboxProps = {
    'aria-label': 'Select report',
    defaultChecked: true,
    inputRef,
    name: 'report',
    readOnly: true,
    required: true,
    value: 'selected',
}
const switchProps: PneSwitchProps = {
    'aria-label': 'Live updates',
    defaultChecked: false,
    inputRef,
    name: 'updates',
}
const labeledProps: PneLabeledCheckboxProps = {
    helperText: 'Selection help',
    label: 'Select all',
}
const labeledSwitchProps: PneLabeledSwitchProps = {
    checked: true,
    helperText: 'Applies after Save',
    readOnly: false,
    size: 'small',
}
const asyncSwitchChange: PneSwitchChangeHandler = async (event, checked) => {
    const input: HTMLInputElement = event.currentTarget
    const nextChecked: boolean = checked
    await Promise.resolve()
    void input
    void nextChecked
}
const expressionSwitchChange: PneSwitchChangeHandler = (_event, checked) => [checked].push(checked)
const asyncSwitchResult: ReturnType<PneSwitchChangeHandler> = Promise.resolve()

const validCreateElements = [
    React.createElement(PneCheckbox, {...checkboxProps, ref: rootRef}),
    React.createElement(PneSwitch, {...switchProps, ref: rootRef}),
    React.createElement(PneLabeledCheckbox, {...labeledProps, ref: rootRef}),
    React.createElement(PneLabeledSwitch, {...labeledSwitchProps, ref: rootRef}),
    React.createElement(PneLabeledSwitch, {label: 'Partial refunds', onChange: asyncSwitchChange}),
]

const validContracts = <>
    <PneCheckbox
        {...checkboxProps}
        onChange={(event, checked) => {
            const input: HTMLInputElement = event.currentTarget
            const nextChecked: boolean = checked
            void input
            void nextChecked
        }}
        ref={rootRef}
        slotProps={{
            input: ownerState => ({
                'aria-label': ownerState.indeterminate ? 'Mixed selection' : 'Selection',
                inputMode: 'none',
                ref: inputRef,
            }),
        }}
    />
    <PneSwitch
        {...switchProps}
        onChange={asyncSwitchChange}
        ref={rootRef}
        slotProps={{
            input: ownerState => ({
                'aria-label': String(ownerState.name),
                ref: inputRef,
            }),
        }}
    />
    <PneLabeledCheckbox
        {...labeledProps}
        inputRef={inputRef}
        ref={rootRef}
    />
</>

const disabledHintContracts = <>
    <PneSwitch aria-label='Default hint' disabled/>
    <PneSwitch aria-label='Specific hint' disabled disabledHint='The filter is mandatory'/>
    <PneSwitch aria-label='Element hint' disabled disabledHint={<span>Shared with other managers</span>}/>
    <PneSwitch aria-label='No hint' disabled disabledHint={false}/>
</>

// @ts-expect-error `true` is not a hint; omit the prop to keep the default text.
const trueDisabledHint = <PneSwitch disabled disabledHint/>

// @ts-expect-error The primary toggle ref points to the MUI span root.
const wrongCheckboxRootRef = <PneCheckbox ref={invalidRootRef}/>

// @ts-expect-error The primary switch ref points to the MUI span root.
const wrongSwitchRootRef = <PneSwitch ref={invalidRootRef}/>

// @ts-expect-error The labeled checkbox ref points to its checkbox span root.
const wrongLabeledRootRef = <PneLabeledCheckbox ref={invalidRootRef}/>

// @ts-expect-error inputRef points to the native HTMLInputElement.
const wrongInputRef = <PneCheckbox inputRef={invalidInputRef}/>

// @ts-expect-error Unknown props must not be accepted.
const unknownCheckboxProp = <PneCheckbox inventedProp/>

// @ts-expect-error Unknown props must not be accepted.
const unknownSwitchProp = <PneSwitch inventedProp/>

void validCreateElements
void validContracts
void expressionSwitchChange
void asyncSwitchResult
void wrongCheckboxRootRef
void wrongSwitchRootRef
void wrongLabeledRootRef
void wrongInputRef
void unknownCheckboxProp
void unknownSwitchProp
void disabledHintContracts
void trueDisabledHint
