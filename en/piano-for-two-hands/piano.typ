#let melody(notes) = notes.clusters().enumerate().map(((i, n)) => {
  let rhythm = if notes.len() == 3 { ("4' dots='1","8","2").at(i) } else { "4" }
  "<note pname='" + n + "' oct='4' dur='" + rhythm + "'/>"
}).join()
#let chords(bar) = bar.map(notes => {
  let tones = notes.matches(regex("[a-g][0-9]")).map(pair => {
    "<note pname='" + pair.text.at(0) + "' oct='" + pair.text.at(1) + "'/>"
  }).join()
  "<chord dur='" + str(bar.len()) + "'>" + tones + "</chord>"
}).join()
#let staff(right,left) = {
 let bars = right.enumerate().map(((i, notes)) => {
  let end = if i == right.len()-1 {" right='end'"} else {""}
  ("<measure n='" + str(i+1) + "'" + end + ">"
    + "<staff n='1'><layer n='1'>" + melody(notes) + "</layer></staff>"
    + "<staff n='2'><layer n='1'>" + chords(left.at(i)) + "</layer></staff></measure>")
}).join()
 "<mei xmlns='http://www.music-encoding.org/ns/mei' meiversion='5.0'>
<music><body><mdiv><score><scoreDef meter.count='4' meter.unit='4'>
<staffGrp symbol='brace' bar.thru='true'>
<staffDef n='1' lines='5' clef.shape='G' clef.line='2'/>
<staffDef n='2' lines='5' clef.shape='F' clef.line='4'/>
</staffGrp></scoreDef><section>" + bars + "</section></score></mdiv></body></music></mei>"
}
