import * as React from 'react'
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'

import {PneConfirmProvider, type PneConfirmOptions, usePneConfirm} from '../src'

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (_key: string, options?: {defaultValue?: string}) => options?.defaultValue ?? _key,
    }),
}))

const autoTestNode = (id: string): HTMLElement => {
    const node = document.querySelector<HTMLElement>(`[data-autotest='${id}']`)
    if (!node) {
        throw new Error(`Missing data-autotest='${id}'`)
    }
    return node
}

const ConfirmTrigger = ({onResult, options}: {onResult: (accepted: boolean) => void; options?: PneConfirmOptions}) => {
    const {confirm} = usePneConfirm()

    return <button onClick={() => void (options ? confirm(options) : confirm()).then(onResult)}>Open confirm</button>
}

describe('PneConfirmProvider', () => {
    it.each([
        ['an ordinary confirmation', {}, 'warning', 'M12 4.5'],
        ['a destructive one', {danger: true}, 'danger', 'M12 4.5'],
        ['an acknowledgement', {showCancel: false}, 'info', 'M11 11'],
        ['an explicit tone', {tone: 'info'}, 'info', 'M11 11'],
    ] as const)('shows %s as an action window of its tone', async (_case, options, tone, glyph) => {
        render(
            <PneConfirmProvider>
                <ConfirmTrigger onResult={jest.fn()} options={options as PneConfirmOptions} />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'Open confirm'}))

        const dialog = await screen.findByRole('dialog', {name: 'Confirm action'})
        expect(dialog.getAttribute('data-pne-modal-variant')).toBe('action')
        expect(dialog.getAttribute('data-pne-modal-tone')).toBe(tone)
        expect(dialog.querySelector('[data-pne-modal-sign] path')?.getAttribute('d')).toMatch(new RegExp(`^${glyph}`))
    })

    it('shows the bin for a removal only', async () => {
        const Trigger = ({kind}: {kind: 'confirmDelete' | 'confirmDestructive'}) => {
            const api = usePneConfirm()
            return <button onClick={() => void api[kind]()}>{kind}</button>
        }
        render(
            <PneConfirmProvider>
                <Trigger kind='confirmDelete' />
                <Trigger kind='confirmDestructive' />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'confirmDelete'}))
        const removal = await screen.findByRole('dialog')
        expect(removal.getAttribute('data-pne-modal-tone')).toBe('danger')
        expect(removal.querySelector('[data-pne-modal-sign] path')?.getAttribute('d')).toMatch(/^M4\.5 7h15/)
        fireEvent.click(autoTestNode('alert.button.cancel'))
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

        fireEvent.click(screen.getByRole('button', {name: 'confirmDestructive'}))
        const destructive = await screen.findByRole('dialog')
        expect(destructive.getAttribute('data-pne-modal-tone')).toBe('danger')
        expect(destructive.querySelector('[data-pne-modal-sign] path')?.getAttribute('d')).toMatch(/^M12 4\.5/)
    })

    it('renders the supported confirm anchors in the modal portal', async () => {
        const {container} = render(
            <PneConfirmProvider>
                <ConfirmTrigger
                    onResult={jest.fn()}
                    options={{
                        autoTestValue: 'order-action:DELETE_ORDER',
                        title: 'Delete item',
                        message: 'This cannot be undone',
                    }}
                />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'Open confirm'}))

        expect(await screen.findByText('This cannot be undone')).toBeTruthy()
        expect(document.body.contains(autoTestNode('alert.container'))).toBe(true)
        expect(container.contains(autoTestNode('alert.container'))).toBe(false)
        expect(screen.getByRole('dialog', {name: 'Delete item'})).toBe(autoTestNode('alert.container'))
        expect(autoTestNode('alert.container').getAttribute('data-autotest-value')).toBe('order-action:DELETE_ORDER')
        expect(autoTestNode('alert.message').textContent).toBe('This cannot be undone')
        expect(autoTestNode('alert.button.close').getAttribute('aria-label')).toBe('Cancel')
        expect(autoTestNode('alert.button.cancel').textContent).toBe('Cancel')
        expect(autoTestNode('alert.button.submit').textContent).toBe('Yes')
    })

    it('resolves true from the destructive confirm action', async () => {
        const onResult = jest.fn()
        render(
            <PneConfirmProvider>
                <ConfirmTrigger onResult={onResult} options={{danger: true, message: 'Delete item?'}} />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'Open confirm'}))
        const submit = await waitFor(() => autoTestNode('alert.button.submit'))

        expect(submit.classList.contains('MuiButton-colorError')).toBe(true)
        fireEvent.click(submit)

        await waitFor(() => expect(onResult).toHaveBeenCalledWith(true))
    })

    it.each([
        ['omitted', undefined],
        ['empty', {message: ''}],
    ] as const)('shows only the sign and the title when the message is %s', async (_case, options) => {
        render(
            <PneConfirmProvider>
                <ConfirmTrigger onResult={jest.fn()} options={options} />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'Open confirm'}))

        expect(await screen.findByRole('dialog', {name: 'Confirm action'})).toBeTruthy()
        expect(document.querySelector("[data-autotest='alert.message']")).toBeNull()
        // An action window: the body holds the sign and the title, with no text under it.
        const body = document.querySelector("[data-pne-modal-body='true']")!
        expect(body.querySelector('[data-pne-modal-sign]')).not.toBeNull()
        expect(body.textContent).toBe('Confirm action')
        expect(autoTestNode('alert.button.cancel').textContent).toBe('Cancel')
        expect(autoTestNode('alert.button.submit').textContent).toBe('Yes')
    })

    it.each([
        ['cancel', 'alert.button.cancel'],
        ['close', 'alert.button.close'],
    ])('resolves false from the %s action', async (_action, autoTestId) => {
        const onResult = jest.fn()
        render(
            <PneConfirmProvider>
                <ConfirmTrigger onResult={onResult} options={{message: 'Continue?'}} />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'Open confirm'}))
        await screen.findByText('Continue?')
        fireEvent.click(autoTestNode(autoTestId))

        await waitFor(() => expect(onResult).toHaveBeenCalledWith(false))
    })

    it('supports dismissible acknowledgement flows without a cancel action', async () => {
        const onResult = jest.fn()
        render(
            <PneConfirmProvider>
                <ConfirmTrigger onResult={onResult} options={{message: 'Configuration required', showCancel: false}} />
            </PneConfirmProvider>,
        )

        fireEvent.click(screen.getByRole('button', {name: 'Open confirm'}))

        expect(await screen.findByText('Configuration required')).toBeTruthy()
        expect(document.querySelector("[data-autotest='alert.button.cancel']")).toBeNull()
        expect(autoTestNode('alert.button.submit')).toBeTruthy()

        fireEvent.click(autoTestNode('alert.button.close'))
        await waitFor(() => expect(onResult).toHaveBeenCalledWith(false))
    })

    it('inherits provider defaults without leaking them into explicit queued overrides', async () => {
        let confirm: (options: PneConfirmOptions) => Promise<boolean> = async () => false
        const CaptureConfirm = () => {
            confirm = usePneConfirm().confirm
            return null
        }

        render(
            <PneConfirmProvider
                defaultOptions={{
                    title: 'Default title',
                    confirmLabel: 'Proceed',
                    cancelLabel: 'Back',
                    danger: true,
                    showCancel: false,
                }}
            >
                <CaptureConfirm />
            </PneConfirmProvider>,
        )

        act(() => {
            void confirm({message: 'Inherited defaults'})
            void confirm({
                title: 'Override title',
                message: 'Explicit overrides',
                confirmLabel: 'Accept',
                cancelLabel: 'Dismiss',
                danger: false,
                showCancel: true,
            })
        })

        expect(await screen.findByText('Inherited defaults')).toBeTruthy()
        expect(screen.getByRole('dialog', {name: 'Default title'})).toBeTruthy()
        expect(autoTestNode('alert.button.submit').classList.contains('MuiButton-colorError')).toBe(true)
        expect(autoTestNode('alert.button.submit').textContent).toBe('Proceed')
        expect(document.querySelector("[data-autotest='alert.button.cancel']")).toBeNull()
        fireEvent.click(autoTestNode('alert.button.submit'))

        expect(await screen.findByText('Explicit overrides')).toBeTruthy()
        expect(screen.getByRole('dialog', {name: 'Override title'})).toBeTruthy()
        expect(autoTestNode('alert.button.submit').classList.contains('MuiButton-colorError')).toBe(false)
        expect(autoTestNode('alert.button.submit').textContent).toBe('Accept')
        expect(autoTestNode('alert.button.cancel').textContent).toBe('Dismiss')
    })

    it('serves destructive and delete presets through the shared queue', async () => {
        let confirmDestructive: ReturnType<typeof usePneConfirm>['confirmDestructive'] = async () => false
        let confirmDelete: ReturnType<typeof usePneConfirm>['confirmDelete'] = async () => false
        const CaptureConfirm = () => {
            ;({confirmDestructive, confirmDelete} = usePneConfirm())
            return null
        }

        render(
            <PneConfirmProvider>
                <CaptureConfirm />
            </PneConfirmProvider>,
        )

        let destructiveResult: Promise<boolean>
        let deleteResult: Promise<boolean>
        act(() => {
            destructiveResult = confirmDestructive({
                message: 'Destructive action',
                confirmLabel: 'Proceed',
            })
            deleteResult = confirmDelete({message: 'Delete item'})
        })

        expect(await screen.findByText('Destructive action')).toBeTruthy()
        expect(autoTestNode('alert.button.submit').classList.contains('MuiButton-colorError')).toBe(true)
        expect(autoTestNode('alert.button.submit').textContent).toBe('Proceed')
        fireEvent.click(autoTestNode('alert.button.submit'))
        await expect(destructiveResult!).resolves.toBe(true)

        expect(await screen.findByText('Delete item')).toBeTruthy()
        expect(autoTestNode('alert.button.submit').classList.contains('MuiButton-colorError')).toBe(true)
        expect(autoTestNode('alert.button.submit').textContent).toBe('Delete')
        fireEvent.click(autoTestNode('alert.button.cancel'))
        await expect(deleteResult!).resolves.toBe(false)
    })

    it('merges delete defaults over common defaults and under per-call options', async () => {
        let confirmDelete: ReturnType<typeof usePneConfirm>['confirmDelete'] = async () => false
        const CaptureConfirm = () => {
            confirmDelete = usePneConfirm().confirmDelete
            return null
        }

        render(
            <PneConfirmProvider
                defaultOptions={{
                    title: 'Common title',
                    confirmLabel: 'Common confirm',
                    cancelLabel: 'Common cancel',
                    showCancel: false,
                }}
                deleteOptions={{
                    title: 'Delete title',
                    confirmLabel: 'Remove',
                    cancelLabel: 'Delete cancel',
                    showCancel: true,
                }}
            >
                <CaptureConfirm />
            </PneConfirmProvider>,
        )

        act(() => {
            void confirmDelete({
                title: 'Call title',
                message: 'Delete configured item',
                cancelLabel: 'Call cancel',
            })
        })

        expect(await screen.findByText('Delete configured item')).toBeTruthy()
        expect(screen.getByRole('dialog', {name: 'Call title'})).toBeTruthy()
        expect(autoTestNode('alert.button.submit').classList.contains('MuiButton-colorError')).toBe(true)
        expect(autoTestNode('alert.button.submit').textContent).toBe('Remove')
        expect(autoTestNode('alert.button.cancel').textContent).toBe('Call cancel')
    })

    it('serves concurrent requests in FIFO order', async () => {
        let confirm: (options: PneConfirmOptions) => Promise<boolean> = async () => false
        const CaptureConfirm = () => {
            confirm = usePneConfirm().confirm
            return null
        }

        render(
            <PneConfirmProvider>
                <CaptureConfirm />
            </PneConfirmProvider>,
        )

        let firstResult: Promise<boolean>
        let secondResult: Promise<boolean>
        act(() => {
            firstResult = confirm({
                autoTestValue: 'first-owner',
                title: 'First',
                message: 'First message',
            })
            secondResult = confirm({
                autoTestValue: 'second-owner',
                title: 'Second',
                message: 'Second message',
            })
        })

        expect(await screen.findByText('First message')).toBeTruthy()
        expect(autoTestNode('alert.container').getAttribute('data-autotest-value')).toBe('first-owner')
        expect(screen.queryByText('Second message')).toBeNull()
        fireEvent.click(autoTestNode('alert.button.submit'))

        await expect(firstResult!).resolves.toBe(true)
        expect(await screen.findByText('Second message')).toBeTruthy()
        expect(autoTestNode('alert.container').getAttribute('data-autotest-value')).toBe('second-owner')
        fireEvent.click(autoTestNode('alert.button.cancel'))
        await expect(secondResult!).resolves.toBe(false)
    })

    it('does not settle the next queued request from a repeated click on the previous submit control', async () => {
        let confirm: (options: PneConfirmOptions) => Promise<boolean> = async () => false
        const CaptureConfirm = () => {
            confirm = usePneConfirm().confirm
            return null
        }

        render(
            <PneConfirmProvider>
                <CaptureConfirm />
            </PneConfirmProvider>,
        )

        let secondSettled = false
        let firstResult: Promise<boolean>
        let secondResult: Promise<boolean>
        act(() => {
            firstResult = confirm({message: 'First destructive action', danger: true})
            secondResult = confirm({message: 'Second destructive action', danger: true})
            void secondResult.then(() => {
                secondSettled = true
            })
        })

        expect(await screen.findByText('First destructive action')).toBeTruthy()
        const firstSubmit = autoTestNode('alert.button.submit')
        fireEvent.click(firstSubmit)
        fireEvent.click(firstSubmit)

        await expect(firstResult!).resolves.toBe(true)
        expect(await screen.findByText('Second destructive action')).toBeTruthy()
        expect(secondSettled).toBe(false)

        fireEvent.click(autoTestNode('alert.button.cancel'))
        await expect(secondResult!).resolves.toBe(false)
    })

    it('resolves the current and queued requests as false on unmount', async () => {
        let confirm: (options: PneConfirmOptions) => Promise<boolean> = async () => false
        const CaptureConfirm = () => {
            confirm = usePneConfirm().confirm
            return null
        }

        const {unmount} = render(
            <PneConfirmProvider>
                <CaptureConfirm />
            </PneConfirmProvider>,
        )

        let firstResult: Promise<boolean>
        let secondResult: Promise<boolean>
        act(() => {
            firstResult = confirm({message: 'First message'})
            secondResult = confirm({message: 'Second message'})
        })

        unmount()

        await expect(Promise.all([firstResult!, secondResult!])).resolves.toEqual([false, false])
    })

    it('fails clearly when the hook is rendered without its provider', () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined)
        const MissingProvider = () => {
            usePneConfirm()
            return null
        }

        expect(() => render(<MissingProvider />)).toThrow('usePneConfirm must be used within <PneConfirmProvider>')
        consoleError.mockRestore()
    })
})
