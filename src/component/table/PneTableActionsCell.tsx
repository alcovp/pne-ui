import React from 'react'
import {Box} from '@mui/material'
import type {SxProps, Theme} from '@mui/material/styles'
import {resolvePneSemanticPalette} from '../../createTheme'
import PneTableCell, {PneTableCellProps} from './PneTableCell'
import {tableControlShellLook} from './tableControlLook'

export type PneTableActionsCellProps = PneTableCellProps

const JUSTIFY: Record<string, string> = {
    center: 'center',
    right: 'flex-end',
}

// UI Kit Button-group-sm: the white shell, 4px around the buttons and between them, a 1px ring, radius 6.
const shellSx: SxProps<Theme> = theme => ({
    ...tableControlShellLook(resolvePneSemanticPalette(theme), 'actions'),
    borderRadius: '6px',
    display: 'inline-flex',
})

/**
 * A cell with the actions of a row (UI Kit Cell: Actions): `PneTableAction` buttons in the white shell of
 * a button group, in the middle of the row. `align` puts the group at the left edge (the default), in
 * the centre or at the right edge of the cell.
 */
const PneTableActionsCell = ({
    ref,
    ...props
}: React.PropsWithoutRef<PneTableActionsCellProps> & {ref?: React.Ref<HTMLTableCellElement>}) => {
    const {align, children, sx, ...rest} = props

    return (
        <PneTableCell
            data-pne-cell='actions'
            {...rest}
            align={align}
            ref={ref}
            sx={
                [
                    // The 32px group stands in the 40px row with the side padding of a value.
                    {padding: '0 12px'},
                    ...(Array.isArray(sx) ? sx : [sx]),
                ] as PneTableCellProps['sx']
            }
        >
            <Box
                sx={{
                    alignItems: 'center',
                    display: 'flex',
                    justifyContent: JUSTIFY[align ?? ''] ?? 'flex-start',
                }}
            >
                <Box sx={shellSx}>{children}</Box>
            </Box>
        </PneTableCell>
    )
}

PneTableActionsCell.displayName = 'PneTableActionsCell'

export default PneTableActionsCell
