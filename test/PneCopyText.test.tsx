import {act, fireEvent, render, screen} from '@testing-library/react'
import * as React from 'react'

import {overlayActions, PNE_COPY_FEEDBACK_MS, PneCopyText, useOverlayStore} from '../src'

describe('PneCopyText', () => {
    const originalClipboard = navigator.clipboard
    const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
    let writeText: jest.Mock

    beforeEach(() => {
        writeText = jest.fn(() => Promise.resolve())
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}})
    })

    afterEach(() => {
        window.getSelection()?.removeAllRanges()
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: originalClipboard})
        if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
        else delete (document as {execCommand?: unknown}).execCommand
        jest.useRealTimers()
        jest.restoreAllMocks()
    })

    const icon = (control: HTMLElement) => control.querySelector<HTMLElement>('[data-pne-copy-icon]')!

    it('copies the value on a click of the icon or the value, answers with the check and no snackbar', async () => {
        jest.useFakeTimers()
        const onCopy = jest.fn()
        const showInfo = jest.spyOn(overlayActions, 'showInfo').mockImplementation(() => undefined)
        render(
            <PneCopyText value='311056' onCopy={onCopy}>
                <b>id 311056</b>
            </PneCopyText>,
        )
        const control = screen.getByRole('button')
        expect(control.textContent).toBe('id 311056')
        expect(control.tabIndex).toBe(0)
        expect(control.getAttribute('data-copy-state')).toBe('idle')
        // The icon comes first, the value after it; the glyph rests in the grey of the row actions (Neutral/600).
        expect(control.firstElementChild).toBe(icon(control))
        // jsdom ignores specificity, so the rule is read from the sheet.
        const restRule = Array.from(document.styleSheets)
            .flatMap(sheet => Array.from(sheet.cssRules))
            .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
            .find(rule => /\[data-pne-copy-icon\]:not\(\[data-copied\]\)$/.test(rule.selectorText))
        expect(restRule?.style.getPropertyValue('color')).toBe('#6E747A')
        expect(window.getComputedStyle(control).cursor).toBe('pointer')

        await act(async () => {
            fireEvent.click(screen.getByText('id 311056'), {detail: 1})
        })
        expect(writeText).toHaveBeenCalledWith('311056')
        expect(onCopy).toHaveBeenCalledTimes(1)
        expect(control.getAttribute('data-copy-state')).toBe('copied')
        expect(icon(control).getAttribute('data-copied')).toBe('true')
        expect(window.getComputedStyle(icon(control)).color).toBe('rgb(43, 165, 93)')
        expect(showInfo).not.toHaveBeenCalled()

        act(() => {
            jest.advanceTimersByTime(PNE_COPY_FEEDBACK_MS)
        })
        expect(control.getAttribute('data-copy-state')).toBe('idle')
    })

    it('copies from the keyboard with Enter and with Space', async () => {
        render(<PneCopyText value='ATManagerLogin' />)
        const control = screen.getByRole('button')

        await act(async () => {
            fireEvent.keyDown(control, {key: 'Enter'})
        })
        await act(async () => {
            fireEvent.keyDown(control, {key: ' '})
            fireEvent.keyUp(control, {key: ' '})
        })

        expect(writeText).toHaveBeenCalledTimes(2)
        expect(writeText).toHaveBeenLastCalledWith('ATManagerLogin')
    })

    it('only selects when the click ends a text selection or a drag inside the value', async () => {
        render(<PneCopyText value='E-7F3A-29C1' />)
        const control = screen.getByRole('button')
        const range = document.createRange()
        range.selectNodeContents(control.querySelector('[data-pne-copy-text-value]')!)
        window.getSelection()!.addRange(range)

        await act(async () => {
            fireEvent.click(control, {detail: 1})
        })
        expect(writeText).not.toHaveBeenCalled()

        window.getSelection()!.removeAllRanges()
        await act(async () => {
            fireEvent.mouseDown(control, {button: 0, clientX: 10, clientY: 10})
            fireEvent.mouseMove(control, {buttons: 1, clientX: 30, clientY: 10})
            fireEvent.mouseUp(control, {button: 0, clientX: 30, clientY: 10})
            fireEvent.click(control, {detail: 1})
        })
        expect(writeText).not.toHaveBeenCalled()

        await act(async () => {
            fireEvent.click(control, {detail: 1})
        })
        expect(writeText).toHaveBeenCalledWith('E-7F3A-29C1')
    })

    it('raises the failure message only when the clipboard refuses the text', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText: jest.fn(() => Promise.reject(new Error('denied')))},
        })
        Object.defineProperty(document, 'execCommand', {configurable: true, value: () => false})
        useOverlayStore.getState().clearSnackbars()
        const onCopy = jest.fn()
        render(<PneCopyText value='311056' failureMessage='Failed to copy text' onCopy={onCopy} />)

        await act(async () => {
            fireEvent.click(screen.getByRole('button'))
        })

        expect(screen.getByRole('button').getAttribute('data-copy-state')).toBe('idle')
        expect(useOverlayStore.getState().snackbars).toEqual([
            expect.objectContaining({message: 'Failed to copy text', variant: 'error', autoHideMs: 5000}),
        ])
        expect(onCopy).not.toHaveBeenCalled()
    })

    it('flows with the words of a sentence when inline, the icon kept with the first character', () => {
        render(
            <p>
                Provide the error id <PneCopyText value='E-7F3A-29C1' inline iconSize={14} />
            </p>,
        )
        const control = screen.getByRole('button')
        expect(window.getComputedStyle(control).display).toBe('inline')
        const head = control.querySelector<HTMLElement>('[data-pne-copy-text-value] > span')!
        expect(window.getComputedStyle(head).whiteSpace).toBe('nowrap')
        expect(head.firstElementChild).toBe(icon(control))
        expect(head.textContent).toBe('E')
        expect(control.textContent).toBe('E-7F3A-29C1')
    })
})
