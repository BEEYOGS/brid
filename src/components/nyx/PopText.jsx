import React from 'react'
import { cn } from '../../lib/utils'

/**
 * Nyx UI "Pop Text" (diadaptasi ke JavaScript).
 * Huruf yang di-hover paling tebal; efeknya memudar ke huruf tetangga.
 * Sumber: https://nyxui.com/components/pop-text
 */
export function PopText({ text, color, hoverColor, className, as: Tag = 'h2' }) {
  return (
    <Tag
      style={{ color, '--pop-text-hover': hoverColor }}
      className={cn('cursor-default', className)}
    >
      {String(text).split('').map((letter, idx) => (
        <span key={`${letter}-${idx}`} className="pop-text-letter">
          {letter === ' ' ? '\u00A0' : letter}
        </span>
      ))}
    </Tag>
  )
}

export default PopText
