/** Short oral-exam questions for each experiment: [question, answer]. */
export type Viva = [string, string][]

const permanganate: Viva = [
  ['Why is no indicator needed?', 'KMnO₄ is a self-indicator: the first extra drop leaves a pale pink colour.'],
  ['Why is H₂SO₄ used and not HCl or HNO₃?', 'KMnO₄ oxidises HCl to chlorine, and HNO₃ is itself an oxidising agent.'],
]
const ohm: Viva = [
  ['State Ohm’s law.', 'At constant temperature and physical conditions, the current through a conductor is proportional to the potential difference across it.'],
  ['How are the ammeter and voltmeter connected?', 'The ammeter in series (very low resistance), the voltmeter in parallel (very high resistance).'],
]

export const VIVA: Record<string, Viva> = {
  C1: [...permanganate, ['What is oxidised in this titration?', 'Fe²⁺ is oxidised to Fe³⁺, and Mn(+7) is reduced to Mn²⁺.']],
  C2: [...permanganate, ['Why is the oxalic acid heated?', 'The reaction is slow at room temperature. About 50–60 °C speeds it up; Mn²⁺ formed then catalyses it.']],
  C3: [
    ['Why is NH₄Cl added before NH₄OH in group III?', 'The common ion NH₄⁺ lowers the OH⁻ concentration, so only the group III hydroxides precipitate.'],
    ['What turns lime water milky?', 'Carbon dioxide, which forms insoluble calcium carbonate.'],
    ['Why use concentrated HCl in a flame test?', 'It turns the salt into its chloride, which is volatile and colours the flame well.'],
  ],
  P1: [...ohm, ['Does resistivity depend on the length of the wire?', 'No. It depends on the material and the temperature.']],
  P8: [...ohm, ['What does the slope of your I–V graph give?', 'The reciprocal of the resistance, 1/R.']],
  P2: [
    ['What is the focal length of a lens?', 'The distance from the optical centre to the principal focus.'],
    ['Where is the object when its image is the same size?', 'At 2f from the lens; the image is then at 2f on the other side.'],
    ['What is parallax?', 'The apparent shift between two things at different distances when you move your eye. It vanishes when they coincide.'],
  ],
  P5: [
    ['What is the relation between f and R?', 'f = R/2.'],
    ['Which image can be caught on a screen?', 'A real image. A concave mirror forms one when the object is beyond the focus.'],
    ['Where is the image if the object is at C?', 'At C itself: real, inverted and the same size.'],
  ],
  P12: [
    ['Why can a convex mirror’s focal length not be found directly?', 'It always forms a virtual image, which cannot be caught on a screen.'],
    ['Why does the image fall on the object here?', 'The rays strike the mirror along its normals and retrace their path.'],
    ['Where is a convex mirror used?', 'As a rear-view mirror, because it gives a wide, erect, diminished view.'],
  ],
  P9: [
    ['What shape is the water lens?', 'Plano-convex: flat on top and curved against the mirror.'],
    ['Why does the pin position change after adding water?', 'The water refracts the rays, so they meet along normals at a smaller distance.'],
    ['Does refractive index depend on the colour of light?', 'Yes. It is larger for violet than for red.'],
  ],
  P13: [
    ['What is the plane mirror for?', 'It sends the rays back along their path, so the pin and image coincide when the pin is at the focus.'],
    ['What kind of lens does the water form?', 'Plano-concave, between the curved lens face and the flat mirror.'],
    ['Does the combination have a longer or shorter focal length?', 'Longer, because the concave water lens is diverging.'],
  ],
  P7: [
    ['What is the least count of a travelling microscope here?', '0.001 cm: one main scale division (0.05 cm) divided by 50 vernier divisions.'],
    ['Why does the ink mark appear raised?', 'Light bends away from the normal as it leaves the denser glass.'],
    ['What is the normal shift?', 'Real thickness minus apparent thickness: t(1 − 1/n).'],
  ],
  P11: [
    ['What happens at minimum deviation?', 'The ray passes symmetrically through the prism: i = e, and inside it is parallel to the base.'],
    ['Give the prism formula.', 'n = sin((A + Dm)/2) / sin(A/2).'],
    ['What is dispersion?', 'The splitting of white light into colours because n differs with wavelength.'],
  ],
  P3: [
    ['What is the figure of merit?', 'The current needed to deflect the galvanometer by one division.'],
    ['Why is it called half deflection?', 'The shunt S is adjusted until the deflection becomes half of its first value.'],
    ['Is a galvanometer more sensitive when k is large or small?', 'Small: less current is needed for one division.'],
  ],
  P10: [
    ['Why is a high resistance put in series?', 'So the voltmeter draws very little current and the galvanometer is not damaged.'],
    ['What is the resistance of an ideal voltmeter?', 'Infinite.'],
    ['How would you make an ammeter instead?', 'Connect a low resistance (shunt) in parallel with the galvanometer.'],
  ],
  P4: [
    ['Why does the wire vibrate at twice the AC frequency?', 'The electromagnet attracts the wire twice in every cycle, once for each half.'],
    ['How do you know the length is the resonating one?', 'The paper rider on the wire is thrown off, because the amplitude is greatest.'],
    ['Why must the wire be magnetic?', 'So the electromagnet can pull it, which is why steel is used.'],
  ],
  P6: [
    ['What is forward bias?', 'The p-side joined to the positive terminal and the n-side to the negative.'],
    ['What is the cut-in voltage of a silicon diode?', 'About 0.7 V. For germanium it is about 0.3 V.'],
    ['What happens to the depletion layer in forward bias?', 'It becomes narrower and the barrier is lowered.'],
  ],
}
