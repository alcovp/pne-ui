import React from 'react'
import type {SxProps, Theme} from '@mui/material/styles'
import {PNE_MONO_FONT} from '../../fonts/monoFont'
import PneTableCell, {PneTableCellProps} from './PneTableCell'

export type PneTableNumberCellProps = Omit<PneTableCellProps, 'align'>

const numberCellSx: SxProps<Theme> = {
    fontFamily: PNE_MONO_FONT,
    // UI Kit Mono/Data: 13/20.
    fontSize: '13px',
    lineHeight: '20px',
    // Digits of one width in the fallback fonts too.
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'right',
    whiteSpace: 'nowrap',
}

/**
 * A cell with a number: an amount, a count, a rate (UI Kit Cell: Numbers). The value stands at the
 * right edge in the mono font 13/20 and does not wrap, so the digits of a column line up.
 */
const PneTableNumberCell = ({
    ref,
    ...props
}: React.PropsWithoutRef<PneTableNumberCellProps> & {ref?: React.Ref<HTMLTableCellElement>}) => {
    const {sx, ...rest} = props

    return (
        <PneTableCell
            data-pne-cell='number'
            {...rest}
            align='right'
            ref={ref}
            sx={[numberCellSx, ...(Array.isArray(sx) ? sx : [sx])] as PneTableCellProps['sx']}
        />
    )
}

PneTableNumberCell.displayName = 'PneTableNumberCell'

export default PneTableNumberCell
