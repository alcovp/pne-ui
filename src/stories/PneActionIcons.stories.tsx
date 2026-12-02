import {Button, Stack} from '@mui/material'
import type {Meta, StoryObj} from '@storybook/react-webpack5'
import * as React from 'react'

import {
    PneAddIcon,
    PneBackIcon,
    PneChevronDownIcon,
    PneCopyIcon,
    PneDeleteIcon,
    PneEditIcon,
    PneExportIcon,
    PneImportIcon,
    PneLinkOutIcon,
    PnePasteIcon,
    PneSearchIcon,
} from '../index'

const meta: Meta = {
    title: 'pne-ui/PneActionIcons',
}

export default meta

type Story = StoryObj

/** The convention of buttons: an icon for an action on something, none for a decision of a form. */
export const Convention: Story = {
    render: () => (
        <Stack sx={{gap: 2}}>
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                <Button variant='soft' startIcon={<PneBackIcon />}>
                    Back
                </Button>
                <Button variant='soft' startIcon={<PneImportIcon />}>
                    Import
                </Button>
                <Button variant='soft' startIcon={<PneExportIcon />}>
                    Export
                </Button>
                <Button variant='contained' startIcon={<PneAddIcon />}>
                    Create gate
                </Button>
            </Stack>
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                <Button variant='soft' endIcon={<PneChevronDownIcon />}>
                    Actions
                </Button>
                <Button variant='contained' startIcon={<PneEditIcon />}>
                    Edit
                </Button>
            </Stack>
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                <Button variant='soft' startIcon={<PneAddIcon />}>
                    Add criteria
                </Button>
                <Button variant='soft' startIcon={<PneDeleteIcon />}>
                    Delete
                </Button>
                <Button variant='soft' startIcon={<PneCopyIcon />}>
                    Copy to clipboard
                </Button>
                <Button variant='soft' startIcon={<PnePasteIcon />}>
                    Paste from clipboard
                </Button>
                <Button variant='soft' endIcon={<PneLinkOutIcon />}>
                    Go to form
                </Button>
                <Button variant='soft' startIcon={<PneSearchIcon />} endIcon={<PneLinkOutIcon />}>
                    Search
                </Button>
            </Stack>
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                <Button variant='soft'>Cancel</Button>
                <Button variant='contained'>Save</Button>
            </Stack>
        </Stack>
    ),
}

/** The three sizes take the icon of the UI Kit Icon slot: 16 · 18 · 24. */
export const Sizes: Story = {
    render: () => (
        <Stack direction='row' sx={{alignItems: 'center', gap: 1}}>
            <Button size='small' variant='contained' startIcon={<PneAddIcon />}>
                Add gate
            </Button>
            <Button size='medium' variant='contained' startIcon={<PneAddIcon />}>
                Add gate
            </Button>
            <Button size='large' variant='contained' startIcon={<PneAddIcon />}>
                Add gate
            </Button>
        </Stack>
    ),
}
