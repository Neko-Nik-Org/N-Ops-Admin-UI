/*
 * Copyright (C) 2026 Neko Nik <nikhil@nekonik.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3
 * as published by the Free Software Foundation.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * version 3 along with this program. If not, see
 * <https://www.gnu.org/licenses/>.
 */

/**
 * Document Picture-in-Picture (Chrome and Edge 116+): an always-on-top browser window the call can
 * be popped out into and moved anywhere on the screen, over other apps. The page's styles are copied
 * in so the call looks the same there; React renders into it through a portal.
 */

interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>
}

const api = () =>
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture

/** False in browsers without Document Picture-in-Picture (Firefox, Safari): the pop-out button is hidden there. */
export const canPip = () => !!api()

/** The pop-out window's starting size; you can resize it like any window. */
export const PIP_SIZE = { width: 400, height: 300 } as const

/** Opens the window (call it straight from a click: the browser needs the gesture). Null if it's refused. */
export const openPipWindow = async (): Promise<Window | null> => {
  const pip = api()
  if (!pip) return null
  let win: Window
  try {
    win = await pip.requestWindow(PIP_SIZE)
  } catch {
    return null
  }
  const doc = win.document
  // relative URLs (fonts, stylesheets) resolve against the app, not the blank PiP document
  const base = doc.createElement('base')
  base.href = document.baseURI
  doc.head.append(base)
  document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => doc.head.append(node.cloneNode(true)))
  doc.documentElement.dataset.theme = document.documentElement.dataset.theme ?? 'dark'
  doc.title = document.title
  doc.body.style.margin = '0'
  doc.body.style.background = '#000'
  return win
}
