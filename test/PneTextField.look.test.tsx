import * as React from 'react'
import {InputAdornment, MenuItem} from '@mui/material'
import {fireEvent, render, screen} from '@testing-library/react'

import {PneField, PneRequiredMark, PneTextField, PneThemeProvider, type Skin} from '../src'

const UI_KIT_SKIN = {experimentalColor: '#026fd7'} as Skin

// jsdom has no layout and ignores selector specificity in getComputedStyle, so the look is checked
// on the rules of the element's own css- class. `&` stands for that class; selectors are compared
// without whitespace.
const ruleValue = (element: Element, selector: string, property: string): string | undefined => {
    const wanted = Array.from(element.classList)
        .filter(className => className.startsWith('css-'))
        .map(className => selector.replace(/&/g, `.${className}`).replace(/\s+/g, ''))
    const values = Array.from(document.styleSheets)
        .flatMap(sheet => Array.from(sheet.cssRules))
        .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
        .filter(rule => wanted.includes(rule.selectorText.replace(/\s+/g, '')))
        .map(rule => rule.style.getPropertyValue(property))
        .filter(Boolean)

    return values[values.length - 1]
}

const OUTLINED_BOX = '.MuiOutlinedInput-root.MuiInputBase-root'
const FILLED_BOX = '.MuiFilledInput-root.MuiInputBase-root'
const OUTLINED = `& ${OUTLINED_BOX}`
const FILLED = `& ${FILLED_BOX}`
const HOVER = ':hover:not(.Mui-disabled):not(.Mui-focused):not(.Mui-error)'

const renderField = (ui: React.ReactElement) => {
    const view = render(<PneThemeProvider skin={UI_KIT_SKIN}>{ui}</PneThemeProvider>)
    const root = view.container.querySelector<HTMLElement>('.MuiTextField-root')!
    return {...view, root}
}

describe('PneTextField (UI Kit look)', () => {
    it('darkens the placeholder under the pointer and in error, and gives the start icon and the chevron the link colour under the pointer', () => {
        const {root} = renderField(<PneTextField label='Name' placeholder='Type a name' />)
        const own = Array.from(root.classList).filter(className => className.startsWith('css-'))
        const rules = Array.from(document.styleSheets)
            .flatMap(sheet => Array.from(sheet.cssRules))
            .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
            .filter(rule => own.some(className => rule.selectorText.includes(`.${className}`)))
        const colorOf = (...parts: string[]) =>
            rules
                .find(rule => parts.every(part => rule.selectorText.replace(/\s+/g, '').includes(part)))
                ?.style.getPropertyValue('color')

        expect(colorOf(`${OUTLINED_BOX}${HOVER}.MuiInputBase-input::placeholder`)).toBe('#6E747A')
        expect(colorOf(`${OUTLINED_BOX}.Mui-error.MuiInputBase-input::placeholder`)).toBe('#565B61')
        expect(colorOf(`${HOVER}.MuiInputAdornment-positionStartsvg`, '.MuiSelect-icon')).toBe('#005EB9')
        expect(colorOf(`${HOVER}.MuiAutocomplete-popupIndicator`)).toBe('#005EB9')
        // The clear cross keeps its own colour.
        expect(
            rules.some(rule => rule.selectorText.includes(':hover') && rule.selectorText.includes('clearIndicator')),
        ).toBe(false)
    })

    it('rings the outlined box by state', () => {
        const {root} = renderField(<PneTextField label='Name' />)

        expect(ruleValue(root, OUTLINED, '--pne-field-ring')).toBe('#E2E9F0')
        expect(ruleValue(root, OUTLINED, '--pne-field-fill')).toBe('transparent')
        expect(
            ruleValue(root, `${OUTLINED}${HOVER}, &[data-pne-state="hover"] ${OUTLINED_BOX}`, '--pne-field-ring'),
        ).toBe('#8D9399')
        expect(
            ruleValue(root, `${OUTLINED}.Mui-focused, &[data-pne-state="focus"] ${OUTLINED_BOX}`, '--pne-field-ring'),
        ).toBe('#026FD7')
        expect(ruleValue(root, `${OUTLINED}.Mui-error`, '--pne-field-ring')).toBe('#CC2538')
        expect(ruleValue(root, `${OUTLINED}.Mui-disabled`, '--pne-field-ring')).toBe('#E2E9F0')
        expect(ruleValue(root, `${OUTLINED}.Mui-disabled`, '--pne-field-fill')).toBe('#F0F4F8')
        expect(ruleValue(root, `${OUTLINED} .MuiInputBase-input.Mui-disabled`, 'color')).toBe('#8D9399')
        expect(ruleValue(root, `&[data-pne-filled] ${OUTLINED_BOX}`, '--pne-field-ring')).toBe('#8D9399')
        expect(ruleValue(root, `${OUTLINED} .MuiOutlinedInput-notchedOutline`, 'border-color')).toBe(
            'var(--pne-field-ring)',
        )
        expect(ruleValue(root, `${OUTLINED} .MuiOutlinedInput-notchedOutline`, 'border-width')).toBe('1px')
        expect(root.querySelector('label')?.textContent).toBe('Name')
    })

    it('draws the Fill variant as a grey box with an inset ring and no underline', () => {
        const {root} = renderField(<PneTextField label='Name' variant='filled' />)

        expect(ruleValue(root, FILLED, '--pne-field-fill')).toBe('#F0F4F8')
        expect(ruleValue(root, FILLED, '--pne-field-ring')).toBe('#F0F4F8')
        expect(ruleValue(root, `${FILLED}${HOVER}, &[data-pne-state="hover"] ${FILLED_BOX}`, '--pne-field-fill')).toBe(
            '#F7FBFF',
        )
        expect(ruleValue(root, `${FILLED}${HOVER}, &[data-pne-state="hover"] ${FILLED_BOX}`, '--pne-field-ring')).toBe(
            '#E2E9F0',
        )
        expect(ruleValue(root, FILLED, 'box-shadow')).toBe('inset 0 0 0 1px var(--pne-field-ring)')
        expect(ruleValue(root, FILLED, 'border-radius')).toBe('4px')
        expect(ruleValue(root, `${FILLED}::before, ${FILLED}::after`, 'display')).toBe('none')
        expect(
            ruleValue(root, `${FILLED}.Mui-focused, &[data-pne-state="focus"] ${FILLED_BOX}`, '--pne-field-fill'),
        ).toBe('transparent')
        // UI Kit Active: a box that holds a value loses the grey fill and keeps a darker ring out of focus.
        expect(ruleValue(root, `&[data-pne-filled] ${FILLED_BOX}`, '--pne-field-ring')).toBe('#8D9399')
        expect(ruleValue(root, `&[data-pne-filled] ${FILLED_BOX}`, '--pne-field-fill')).toBe('transparent')
    })

    it('keeps no room for a label inside a filled box, with a label of its own or without one', () => {
        const bare = renderField(<PneTextField aria-label='Bare' variant='filled' />)
        expect(bare.root.querySelector('.MuiFilledInput-root')?.classList.contains('MuiInputBase-hiddenLabel')).toBe(
            true,
        )
        bare.unmount()

        const labelled = renderField(<PneTextField label='Name' variant='filled' />)
        expect(
            labelled.root.querySelector('.MuiFilledInput-root')?.classList.contains('MuiInputBase-hiddenLabel'),
        ).toBe(true)
    })

    it.each([
        ['small', '24px', '12px', '16px', '4px 8px'],
        ['medium', '32px', '14px', '20px', '6px 8px'],
        ['large', '40px', '14px', '20px', '10px 12px'],
    ] as const)('makes the %s box %s high with the text of its size', (size, height, fontSize, lineHeight, padding) => {
        const {root} = renderField(<PneTextField aria-label='Name' size={size} />)
        const sized = `&[data-pne-size="${size}"]`

        expect(root.getAttribute('data-pne-size')).toBe(size)
        expect(ruleValue(root, `${sized} .MuiInputBase-root`, 'min-height')).toBe(height)
        expect(ruleValue(root, `${sized} .MuiInputBase-input`, 'font-size')).toBe(fontSize)
        expect(ruleValue(root, `${sized} .MuiInputBase-input`, 'line-height')).toBe(lineHeight)
        expect(ruleValue(root, `${sized} .MuiInputBase-input`, 'height')).toBe(lineHeight)
        expect(ruleValue(root, `${sized} .MuiInputBase-input`, 'padding')).toBe(padding)
        // A one-line input is as high as the box and centres its text itself, with no paddings above and below.
        expect(ruleValue(root, `${sized} input.MuiInputBase-input`, 'height')).toBe(height)
        expect(ruleValue(root, `${sized} input.MuiInputBase-input`, 'padding-top')).toBe('0px')
        expect(ruleValue(root, `${sized} input.MuiInputBase-input`, 'padding-bottom')).toBe('0px')
        // The value of a select is one line as high as the box.
        expect(ruleValue(root, `${sized} .MuiSelect-select.MuiInputBase-input`, 'line-height')).toBe(height)
        expect(ruleValue(root, `${sized} .MuiSelect-select.MuiInputBase-input`, 'padding-top')).toBe('0px')
        // MUI keeps its compact base under the geometry of pne-ui, whatever the size.
        expect(root.querySelector('.MuiInputBase-root')?.classList.contains('MuiInputBase-sizeSmall')).toBe(true)
    })

    it('is medium unless a size is given', () => {
        const {root} = renderField(<PneTextField aria-label='Name' />)

        expect(root.getAttribute('data-pne-size')).toBe('medium')
    })

    it('sets its own label over the box, 12/16 Medium, and never floats it', () => {
        const {root} = renderField(<PneTextField label='Name' placeholder='Type a name' />)
        const label = '& > .MuiInputLabel-root'

        expect(ruleValue(root, label, 'position')).toBe('static')
        expect(ruleValue(root, label, 'transform')).toBe('none')
        expect(ruleValue(root, label, 'font-size')).toBe('12px')
        expect(ruleValue(root, label, 'line-height')).toBe('16px')
        expect(ruleValue(root, label, 'font-weight')).toBe('500')
        expect(ruleValue(root, label, 'margin-bottom')).toBe('4px')
        expect(ruleValue(root, label, 'color')).toBe('#565B61')
        expect(ruleValue(root, `${label}.Mui-focused, ${label}.Mui-error`, 'color')).toBe('#565B61')
        // The ring is whole: no notch for the label; the placeholder shows under a label that stands above.
        expect(ruleValue(root, `${OUTLINED} .MuiOutlinedInput-notchedOutline legend`, 'display')).toBe('none')
        expect(ruleValue(root, `${OUTLINED} .MuiOutlinedInput-notchedOutline`, 'top')).toBe('0')
        expect(
            ruleValue(
                root,
                `${OUTLINED} .MuiInputBase-input::placeholder, ${FILLED} .MuiInputBase-input::placeholder`,
                'opacity',
            ),
        ).toBe('1')
    })

    it('marks a box that holds a value: a controlled one, a default one and one typed in', () => {
        const controlled = renderField(<PneTextField aria-label='Name' onChange={() => undefined} value='Anna' />)
        expect(controlled.root.hasAttribute('data-pne-filled')).toBe(true)
        controlled.rerender(
            <PneThemeProvider skin={UI_KIT_SKIN}>
                <PneTextField aria-label='Name' onChange={() => undefined} value='' />
            </PneThemeProvider>,
        )
        expect(controlled.root.hasAttribute('data-pne-filled')).toBe(false)
        controlled.unmount()

        const withDefault = renderField(<PneTextField aria-label='Name' defaultValue='Anna' />)
        expect(withDefault.root.hasAttribute('data-pne-filled')).toBe(true)
        withDefault.unmount()

        const onInput = jest.fn()
        const typed = renderField(<PneTextField aria-label='Name' onInput={onInput} />)
        expect(typed.root.hasAttribute('data-pne-filled')).toBe(false)
        fireEvent.input(screen.getByRole('textbox'), {target: {value: 'A'}})
        expect(typed.root.hasAttribute('data-pne-filled')).toBe(true)
        expect(onInput).toHaveBeenCalledTimes(1)
        fireEvent.input(screen.getByRole('textbox'), {target: {value: ''}})
        expect(typed.root.hasAttribute('data-pne-filled')).toBe(false)
    })

    it('makes a multiline field of no set rows the 88px UI Kit box with a corner to drag', () => {
        const {root} = renderField(<PneTextField aria-label='Comment' multiline size='medium' />)
        const sized = '&[data-pne-size="medium"]'
        const textarea = `${sized}[data-pne-resize="default"] .MuiInputBase-multiline .MuiInputBase-input`

        expect(root.getAttribute('data-pne-resize')).toBe('default')
        // A plain textarea: MUI's own would size itself and undo the drag.
        expect(root.querySelectorAll('textarea')).toHaveLength(1)
        expect(ruleValue(root, `${sized} .MuiInputBase-multiline`, 'padding')).toBe('6px 4px 4px 8px')
        expect(ruleValue(root, textarea, 'height')).toBe('78px')
        expect(ruleValue(root, `${sized}[data-pne-resize] .MuiInputBase-multiline .MuiInputBase-input`, 'resize')).toBe(
            'vertical',
        )
    })

    it.each([
        ['small', '4px 4px 4px 8px', '80px'],
        ['large', '10px 4px 4px 12px', '74px'],
    ] as const)(
        'gives a %s multiline field the paddings of its one-line field and keeps the 88px box',
        (size, padding, height) => {
            const {root} = renderField(<PneTextField aria-label='Comment' multiline size={size} />)
            const sized = `&[data-pne-size="${size}"]`

            expect(ruleValue(root, `${sized} .MuiInputBase-multiline`, 'padding')).toBe(padding)
            expect(
                ruleValue(
                    root,
                    `${sized}[data-pne-resize="default"] .MuiInputBase-multiline .MuiInputBase-input`,
                    'height',
                ),
            ).toBe(height)
        },
    )

    it('keeps the rows a consumer sets, and lets a box with minRows or maxRows grow with its text', () => {
        const fixed = renderField(<PneTextField aria-label='Comment' multiline rows={5} />)
        expect(fixed.root.getAttribute('data-pne-resize')).toBe('rows')
        expect(fixed.root.querySelectorAll('textarea')).toHaveLength(1)
        expect(fixed.root.querySelector('textarea')?.getAttribute('rows')).toBe('5')
        fixed.unmount()

        const growing = renderField(<PneTextField aria-label='Comment' minRows={2} multiline />)
        expect(growing.root.hasAttribute('data-pne-resize')).toBe(false)
        // MUI's own textarea keeps a hidden twin to measure the text.
        expect(growing.root.querySelectorAll('textarea')).toHaveLength(2)
    })

    it('keeps an input component of the consumer in a multiline field of fixed rows', () => {
        const Editor = ({
            ref,
            ...props
        }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {ref?: React.Ref<HTMLTextAreaElement>}) => (
            <textarea {...props} data-testid='ConsumerEditor' ref={ref} />
        )
        Editor.displayName = 'Editor'
        renderField(<PneTextField aria-label='Comment' multiline slotProps={{input: {inputComponent: Editor}}} />)

        expect(screen.getByTestId('ConsumerEditor')).not.toBeNull()
    })

    it('colours the value, placeholder and helper text by UI Kit role', () => {
        const {root} = renderField(<PneTextField helperText='Format hint' label='Name' />)

        expect(ruleValue(root, `${OUTLINED} .MuiInputBase-input, ${FILLED} .MuiInputBase-input`, 'color')).toBe(
            '#2C3136',
        )
        expect(
            ruleValue(
                root,
                `${OUTLINED} .MuiInputBase-input::placeholder, ${FILLED} .MuiInputBase-input::placeholder`,
                'color',
            ),
        ).toBe('#8D9399')
        expect(ruleValue(root, '& .MuiFormHelperText-root', 'color')).toBe('#565B61')
        expect(ruleValue(root, '& .MuiFormHelperText-root.Mui-error', 'color')).toBe('#B1182C')
    })

    it('sets the helper text 12/16 under the box with no indent, behind a warning sign in error', () => {
        const {root} = renderField(<PneTextField error helperText='Fix it' label='Name' />)
        const helper = '& .MuiFormHelperText-root'

        expect(ruleValue(root, helper, 'font-size')).toBe('12px')
        expect(ruleValue(root, helper, 'line-height')).toBe('16px')
        expect(ruleValue(root, helper, 'margin-top')).toBe('4px')
        expect(ruleValue(root, helper, 'margin-left')).toBe('0px')
        expect(ruleValue(root, `${helper}.Mui-error::before`, 'width')).toBe('16px')
        expect(ruleValue(root, `${helper}.Mui-error::before`, 'background-color')).toBe('currentColor')
        // The sign stands in the padding: a long error keeps the five-line clamp of the theme.
        expect(ruleValue(root, `${helper}.Mui-error`, 'padding-left')).toBe('20px')
        expect(ruleValue(root, `${helper}.Mui-error`, 'display')).toBeUndefined()
        expect(ruleValue(root, `${helper}.Mui-error::before`, 'position')).toBe('absolute')
    })

    it('draws the PneSelect chevron and list in select mode', () => {
        const {root} = renderField(
            <PneTextField label='Server' onChange={() => undefined} select value='a'>
                <MenuItem value='a'>Email</MenuItem>
            </PneTextField>,
        )

        expect(root.querySelector('.MuiSelect-icon')?.getAttribute('data-testid')).toBe('PneChevronDownIcon')
        fireEvent.mouseDown(screen.getByRole('combobox'), {button: 0})
        const menu = document.querySelector<HTMLElement>('.MuiMenu-root')!
        expect(ruleValue(menu, '& .MuiMenu-paper', 'border-radius')).toBe('8px')
        // The list takes the size of the field.
        expect(menu.getAttribute('data-pne-size')).toBe('medium')
    })

    it('keeps the browser list of a native select', () => {
        const {root} = renderField(
            <PneTextField
                label='Server'
                onChange={() => undefined}
                select
                slotProps={{select: {native: true}}}
                value='a'
            >
                <option value='a'>Email</option>
            </PneTextField>,
        )

        expect(root.querySelector('[data-testid="PneChevronDownIcon"]')).toBeNull()
    })

    it('marks a pinned specimen state on the root', () => {
        const {root} = renderField(<PneTextField data-pne-state='focus' label='Pinned' />)

        expect(root.getAttribute('data-pne-state')).toBe('focus')
    })
})

describe('PneField (UI Kit look)', () => {
    it('keeps the label colour in error and turns the helper text red', () => {
        const {container} = render(
            <PneThemeProvider skin={UI_KIT_SKIN}>
                <PneField error helperText='Fix it' label='Email'>
                    <PneTextField />
                </PneField>
            </PneThemeProvider>,
        )
        const label = container.querySelector('.MuiFormLabel-root')!
        const helper = container.querySelector('.MuiFormControl-root > .MuiFormHelperText-root')!

        expect(ruleValue(label, '&', 'color')).toBe('#565B61')
        expect(ruleValue(label, '&.Mui-focused, &.Mui-error', 'color')).toBe('#565B61')
        expect(ruleValue(helper, '&.Mui-error', 'color')).toBe('#B1182C')
        // The helper text of the field looks as the one of PneTextField: no indent, a warning sign in error.
        expect(ruleValue(helper, '&', 'margin-left')).toBe('0px')
        expect(ruleValue(helper, '&', 'font-size')).toBe('12px')
        expect(ruleValue(helper, '&.Mui-error::before', 'width')).toBe('16px')
    })

    it('marks a required field with a red star right after the label', () => {
        const {container} = render(
            <PneThemeProvider skin={UI_KIT_SKIN}>
                <PneField label='Email' required>
                    <PneTextField />
                </PneField>
                <PneTextField label='Name' required />
            </PneThemeProvider>,
        )
        const marks = container.querySelectorAll('.MuiFormLabel-asterisk')

        expect(marks).toHaveLength(2)
        const [inField, ownLabel] = Array.from(marks)
        expect(ruleValue(inField.parentElement!, '& .MuiFormLabel-asterisk', 'color')).toBe('#B1182C')
        // MUI puts a thin space before its star: the text of the element is folded, the star is drawn again.
        expect(ruleValue(inField.parentElement!, '& .MuiFormLabel-asterisk', 'font-size')).toBe('0')
        expect(ruleValue(inField.parentElement!, '& .MuiFormLabel-asterisk', 'line-height')).toBe('0')
        expect(ruleValue(inField.parentElement!, '& .MuiFormLabel-asterisk::after', 'content')).toBe('"*"')
        expect(ruleValue(inField.parentElement!, '& .MuiFormLabel-asterisk::after', 'font-size')).toBe('12px')
        const ownRoot = ownLabel.closest<HTMLElement>('.MuiFormControl-root')!
        expect(ruleValue(ownRoot, '& > .MuiInputLabel-root .MuiFormLabel-asterisk', 'color')).toBe('#B1182C')
        expect(ruleValue(ownRoot, '& > .MuiInputLabel-root .MuiFormLabel-asterisk::after', 'content')).toBe('"*"')
    })

    it('gives the same star to a label the application draws itself', () => {
        const {container} = render(
            <PneThemeProvider skin={UI_KIT_SKIN}>
                <PneTextField
                    label={
                        <>
                            Amount
                            <PneRequiredMark />
                        </>
                    }
                />
            </PneThemeProvider>,
        )
        const mark = container.querySelector('.PneRequiredMark')!

        expect(mark.textContent).toBe('*')
        expect(container.querySelector('label')?.textContent).toBe('Amount*')
        expect(ruleValue(mark, '&', 'color')).toBe('#B1182C')
        // A sign only: the input is not required for the browser.
        expect(container.querySelector('input')?.required).toBe(false)
    })

    it('sets the label over the control 12/16 Medium', () => {
        const {container} = render(
            <PneThemeProvider skin={UI_KIT_SKIN}>
                <PneField label='Email'>
                    <PneTextField />
                </PneField>
            </PneThemeProvider>,
        )
        const root = container.querySelector<HTMLElement>('.MuiFormControl-root')!
        const label = container.querySelector('.MuiFormLabel-root')!

        expect(ruleValue(label, '&', 'font-size')).toBe('12px')
        expect(ruleValue(label, '&', 'line-height')).toBe('16px')
        expect(ruleValue(label, '&', 'font-weight')).toBe('500')
        expect(ruleValue(root, '&', 'gap')).toBe('4px')
    })

    it('reads a label inside the box as the value', () => {
        const {root} = renderField(
            <PneTextField
                aria-label='Mark in'
                slotProps={{input: {startAdornment: <InputAdornment position='start'>Mark in</InputAdornment>}}}
            />,
        )

        expect(
            ruleValue(root, '& .MuiInputAdornment-root, & .MuiInputAdornment-root .MuiTypography-root', 'color'),
        ).toBe('#2C3136')
    })
})
