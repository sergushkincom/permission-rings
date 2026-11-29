'use client'

import { useEffect, useRef, useState } from 'react'
import type { ContextKey } from '@/lib/panel-data'
import { SHARE_PARAM, shareParam } from '@/lib/share'
import type { Policies } from '@/lib/rings'
import { cn } from '@/lib/utils'

const COPIED_MS = 2000

function hrefFor(token: string | null) {
  const url = new URL(window.location.href)
  if (token) url.searchParams.set(SHARE_PARAM, token)
  else url.searchParams.delete(SHARE_PARAM)
  return url
}

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.left = '-9999px'
      document.body.append(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}

export function CopyLinkButton({ context, policies }: { context: ContextKey; policies: Policies }) {
  const token = shareParam(context, policies)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    const url = hrefFor(token)
    const next = `${url.pathname}${url.search}${url.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (next !== current) window.history.replaceState(window.history.state, '', next)
  }, [token])

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  async function copy() {
    const ok = await writeClipboard(hrefFor(token).toString())
    if (!ok) return
    setCopied(true)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setCopied(false)
    }, COPIED_MS)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? 'Copied' : 'Copy link'}
        className={cn(
          'grid h-[26px] place-items-center rounded-lg px-2.5 text-[13px] leading-[18px] font-medium outline-none transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-settled',
          copied ? 'text-settled' : 'text-body hover:text-foreground',
        )}
      >
        <span className={cn('[grid-area:1/1]', copied && 'invisible')} aria-hidden={copied}>
          Copy link
        </span>
        <span className={cn('[grid-area:1/1]', !copied && 'invisible')} aria-hidden={!copied}>
          Copied
        </span>
      </button>
      <span role="status" className="sr-only">
        {copied ? 'Link copied' : ''}
      </span>
    </>
  )
}
