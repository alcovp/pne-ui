import {act, fireEvent, render, screen} from '@testing-library/react'
import * as React from 'react'

import {overlayActions, PNE_COPY_FEEDBACK_MS, PneCopyIcon, useOverlayStore, usePneCopyFeedback} from '../src'

const CopyField = ({text, failureMessage}: {text: string; failureMessage?: string}) => {
    const {copied, copy} = usePneCopyFeedback({failureMessage})
    return (
        <button type='button' onClick={() => void copy(text)}>
            <PneCopyIcon copied={copied} data-testid='icon' />
            {text}
        </button>
    )
}

describe('PneCopyIcon and usePneCopyFeedback', () => {
    const originalClipboard = navigator.clipboard
    const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')

    afterEach(() => {
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: originalClipboard})
        if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
        else delete (document as {execCommand?: unknown}).execCommand
        jest.useRealTimers()
        jest.restoreAllMocks()
    })

    it('turns the copy glyph into a check for a moment after a copy, then settles back, without a snackbar', async () => {
        jest.useFakeTimers()
        const writeText = jest.fn(() => Promise.resolve())
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}})
        const showInfo = jest.spyOn(overlayActions, 'showInfo').mockImplementation(() => undefined)
        render(<CopyField text='311056' />)
        const icon = screen.getByTestId('icon')
        expect(icon.getAttribute('data-copied')).toBeNull()

        await act(async () => {
            fireEvent.click(screen.getByRole('button'))
        })
        expect(writeText).toHaveBeenCalledWith('311056')
        expect(icon.getAttribute('data-copied')).toBe('true')
        expect(showInfo).not.toHaveBeenCalled()

        act(() => {
            jest.advanceTimersByTime(PNE_COPY_FEEDBACK_MS)
        })
        expect(icon.getAttribute('data-copied')).toBeNull()
        expect(icon.getAttribute('data-settling')).toBe('true')
        act(() => {
            jest.advanceTimersByTime(200)
        })
        expect(icon.getAttribute('data-settling')).toBeNull()
    })

    it('raises the failure message only when the clipboard refuses the text', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText: jest.fn(() => Promise.reject(new Error('denied')))},
        })
        Object.defineProperty(document, 'execCommand', {configurable: true, value: () => false})
        useOverlayStore.getState().clearSnackbars()
        render(<CopyField text='311056' failureMessage='Failed to copy text' />)

        await act(async () => {
            fireEvent.click(screen.getByRole('button'))
        })
        expect(screen.getByTestId('icon').getAttribute('data-copied')).toBeNull()
        expect(useOverlayStore.getState().snackbars).toEqual([
            expect.objectContaining({message: 'Failed to copy text', variant: 'error', autoHideMs: 5000}),
        ])
    })
})
