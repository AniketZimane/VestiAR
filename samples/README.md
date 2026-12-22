# Sample test data (synthetic: rendered mannequins, not real people)

1. `npm start`, then enter the person's height from expected.csv.
2. Upload photos/person_X_front.png, person_X_side.png and (optional) person_X_back.png. Click "Measure from photos".
3. If no person is detected (mannequins may not be), type the values from expected.csv into Measurements.
4. Upload a file from fabrics/ under "Or upload a fabric swatch". Each swatch covers 10 x 10 cm.
5. For each garment, compare the recommended size with expected.csv (Cotton, Regular).

expected.csv holds the TRUE body values and the size the app gives for them.

## Measurement maths on these images
Run with ideal (hand-calculated) landmarks, so the pose model was NOT involved:
height, shoulder and arm within 0.3 cm; chest about 3 cm low; waist 3 to 6 cm high;
hip 5 cm low; inseam 3 cm high. This can move the recommendation by a size, so check
the measurements. Calibrate with real people, not these mannequins.
