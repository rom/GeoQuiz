// Package web embeds GeoQuiz's browser client.
package web

import "embed"

// FS is the client: HTML, scripts, styles, data, images, fonts and vendored
// libraries.
//
//go:embed index.html favicon.svg manifest.webmanifest css js img data vendor fonts i18n
var FS embed.FS
