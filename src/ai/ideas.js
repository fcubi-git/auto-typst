import { t } from '../i18n.js'
import { library } from './library.js'
const prompts = {
  scoryst:
    'Crea con Scoryst una partitura horizontal de cuatro compases en do mayor y 4/4. Haz que los dos primeros sean una pregunta y los otros dos una respuesta. Añade un ejercicio de solfeo.',
  keyle:
    'Prepara con Keyle una chuleta de diez atajos de Windows para clase. Agrúpalos por ventanas, edición y capturas. Dibuja las teclas y añade un pequeño reto.',
  fletcher:
    'Diseña con Fletcher un diagrama de flujo para diagnosticar por qué no imprime una impresora. Incluye decisiones de sí o no y una vuelta a la prueba inicial.',
  zap: 'Dibuja con Zap un circuito RLC serie con fuente de alterna, resistencia de 100 Ω, bobina de 50 mH y condensador de 10 µF. Indica el sentido de la corriente y calcula la resonancia.',
  digidraw:
    'Crea con Digidraw un cronograma de ocho intervalos para dos señales A y B y su salida XOR. Explica cuándo cambia la salida.',
  circuiteria:
    'Representa con Circuiteria un invernadero automático con sensor de humedad, controlador y bomba de agua. Conecta los bloques con flechas y explica la realimentación.',
  'k-mapper':
    'Genera con K-mapper un mapa de Karnaugh de cuatro variables para los minterms 0, 2, 8 y 10. Agrupa las cuatro esquinas y deduce la función simplificada.',
  pintorita:
    'Crea con Pintorita un diagrama de secuencia UML del préstamo de un libro. Incluye al lector, la biblioteca y el catálogo, con sus peticiones y respuestas.',
  cetz: 'Dibuja con CeTZ una octava de piano con siete teclas blancas y cinco negras. Resalta do, mi y sol en verde y escribe el nombre de cada nota debajo.',
  lilaq:
    'Representa con Lilaq dos ondas sinusoidales desfasadas 90 grados durante dos periodos. Usa colores distintos e identifica la señal adelantada.',
}
export function setupIdeas(dialog, list, input) {
  for (const { name, label } of library) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.library = name
    const title = document.createElement('strong')
    title.textContent = t(label) + ' · ' + name
    const prompt = t(prompts[name])
    button.append(title, prompt)
    button.onclick = () => {
      input.value += (input.value ? '\n' : '') + prompt
      dialog.close()
      input.focus()
      input.setSelectionRange(input.value.length, input.value.length)
      input.scrollTop = input.scrollHeight
    }
    list.append(button)
  }
}
