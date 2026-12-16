#set page(paper: "a4", margin: 24mm)
#set text(lang: "es", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#import "@preview/scoryst:0.2.0": score
#import "piano.typ": staff
#set page(flipped: true, margin: (x: 20mm, y: 22mm))
#set par(justify: false)
#text(11pt, tracking: 1.6pt, fill: accent)[PIANO   /   INICIACIÓN]
#line(length: 100%, stroke: 1pt + accent)
#v(6mm)
#text(30pt, weight: "bold")[Himno a la alegría]
#h(1fr) Ludwig van Beethoven

#text(14pt)[Sinfonía n.º 9 · Fragmento en do mayor]
#v(1fr)
// Cada cadena representa un compás. Las notas corresponden a do, re, mi, fa, sol, la y si.
// Melodía en clave de sol
#let right = ("eefg","gfed","ccde","edd","eefg","gfed","ccde","dcc")
// Acordes en clave de fa en cuarta línea. El número indica la octava.
#let c = "c3e3g3"
#let g = "g2b2d3"
#let left = ((c,), (g,), (c,), (g,), (c,), (g,), (c,), (g,c))
#score(staff(right, left), width: 100%, options: (breaks: "none", page-width: 2800, adjust-page-width: true))
#v(1fr)
#line(length: 100%, stroke: 0.5pt + accent)
#text(fill: accent)[*Mano derecha*] · Melodía en clave de sol
#h(1fr)
#text(fill: accent)[*Mano izquierda*] · Acordes en clave de fa

