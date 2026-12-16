#set page(paper: "a4", margin: 24mm)
#set text(lang: "en", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#text(18pt, fill: accent)[*Full name*] \
Address · Telephone
#line(length: 100%, stroke: accent)
#align(right)[City, Date]

*Recipient* \
Organisation

#v(1em)
*Subject:* Request for information

Dear Sir or Madam,

I would like to know the registration deadlines and requirements.

Thank you for your time.

Yours faithfully,

#v(2cm)
#line(length: 55mm)

