#set page(paper: "a4", margin: 24mm)
#set text(lang: "en", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#import "@preview/scoryst:0.2.0": score
#import "piano.typ": staff
#set page(flipped: true, margin: (x: 20mm, y: 22mm))
#set par(justify: false)
#text(11pt, tracking: 1.6pt, fill: accent)[PIANO   /   BEGINNER]
#line(length: 100%, stroke: 1pt + accent)
#v(6mm)
#text(30pt, weight: "bold")[Ode to Joy]
#h(1fr) Ludwig van Beethoven

#text(14pt)[Symphony No. 9 · Excerpt in C major]
#v(1fr)
// Each string is one bar. Note names are C, D, E, F, G, A and B.
// Melody in treble clef
#let right = ("eefg","gfed","ccde","edd","eefg","gfed","ccde","dcc")
// Bass clef chords. Numbers indicate octaves.
#let c = "c3e3g3"
#let g = "g2b2d3"
#let left = ((c,), (g,), (c,), (g,), (c,), (g,), (c,), (g,c))
#score(staff(right, left), width: 100%, options: (breaks: "none", page-width: 2800, adjust-page-width: true))
#v(1fr)
#line(length: 100%, stroke: 0.5pt + accent)
#text(fill: accent)[*Right hand*] · Melody in treble clef
#h(1fr)
#text(fill: accent)[*Left hand*] · Chords in bass clef

