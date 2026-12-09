import * as React from 'react'
import {fireEvent, render, screen, waitFor} from '@testing-library/react'

import {
    AbstractEntity,
    LinkedEntityTypeEnum,
    MultichoiceFilterTypeEnum,
    MultigetCriterion,
    MultigetSelect,
    MultigetSelectStoreProvider,
    SearchUIDefaults,
    SearchUIProvider,
} from '../src'

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}))

type GetMatchLinkedItemsRequest = Parameters<SearchUIDefaults['getMatchLinkedItems']>[0]

beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: jest.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            addListener: jest.fn(),
            removeListener: jest.fn(),
            dispatchEvent: jest.fn(),
        })),
    })
})

describe('MultigetSelect search text', () => {
    const gateCriterion: MultigetCriterion = {
        entityType: LinkedEntityTypeEnum.GATE,
        filterType: MultichoiceFilterTypeEnum.NONE,
        searchString: '',
        selectedItems: '',
        selectedItemNames: '',
        deselectedItems: '',
        deselectedItemNames: '',
    }

    it('searches and saves a pasted value without the spaces at its edges (#174531)', async () => {
        const getMatchLinkedItems = jest.fn(
            async (_request: GetMatchLinkedItemsRequest): Promise<AbstractEntity[]> => [],
        )
        const onSave = jest.fn()
        const {container} = render(
            <SearchUIProvider defaults={{getMatchLinkedItems}}>
                <MultigetSelectStoreProvider>
                    <MultigetSelect
                        actionsPlacement='inline'
                        linkedMultigetCriteria={[]}
                        multigetCriterion={gateCriterion}
                        onCancel={jest.fn()}
                        onSave={onSave}
                    />
                </MultigetSelectStoreProvider>
            </SearchUIProvider>,
        )
        const search = container.querySelector<HTMLInputElement>(
            'input[data-autotest="criterion-multiget-search"]',
        ) as HTMLInputElement

        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenCalled()
        })

        // As copied from a table cell: a no-break space before, a tab after.
        fireEvent.change(search, {target: {value: '\u00a03993\t'}})
        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenLastCalledWith(expect.objectContaining({searchString: '3993'}))
        })
        expect(search.value).toBe('\u00a03993\t')

        fireEvent.click(
            container.querySelector<HTMLButtonElement>(
                'button[data-autotest="criterion-multiget-search-label"][data-autotest-value="mid"]',
            ) as HTMLButtonElement,
        )
        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenLastCalledWith(expect.objectContaining({searchString: 'mid:3993'}))
        })

        fireEvent.click(screen.getByRole('button', {name: 'save'}))
        await waitFor(() => {
            expect(onSave).toHaveBeenCalledWith(expect.objectContaining({searchString: '3993'}))
        })
    })
})
