import {Button, Stack, Typography} from '@mui/material'
import type {Meta, StoryObj} from '@storybook/react-webpack5'
import * as React from 'react'

import {PneCopyIcon, usePneCopyFeedback} from '../index'

const meta: Meta<typeof PneCopyIcon> = {
    title: 'pne-ui/PneCopyIcon',
    component: PneCopyIcon,
}

export default meta

type Story = StoryObj<typeof PneCopyIcon>

/** The two states side by side: before a copy and right after it. */
export const States: Story = {
    render: () => (
        <Stack direction='row' sx={{alignItems: 'center', gap: 3}}>
            <Stack direction='row' sx={{alignItems: 'center', color: 'primary.main', gap: 0.5}}>
                <PneCopyIcon />
                <Typography component='span'>311056</Typography>
            </Stack>
            <Stack direction='row' sx={{alignItems: 'center', color: 'primary.main', gap: 0.5}}>
                <PneCopyIcon copied />
                <Typography component='span'>311056</Typography>
            </Stack>
        </Stack>
    ),
}

const CopyButton = () => {
    const {copied, copy} = usePneCopyFeedback({failureMessage: 'Failed to copy text'})
    return (
        <Button variant='soft' startIcon={<PneCopyIcon copied={copied} />} onClick={() => void copy('template')}>
            Copy to clipboard
        </Button>
    )
}

/** A click copies: the icon pops into a check for 1.5 s and settles back, no snackbar. */
export const InAButton: Story = {
    render: () => <CopyButton />,
}
