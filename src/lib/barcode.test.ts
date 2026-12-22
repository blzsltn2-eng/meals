import { expect, test } from 'vitest'
import { cleanBarcode, draftFromProduct } from './barcode'

test('accepts real barcodes and catches wrong ones', () => {
  expect(cleanBarcode('3017620422003')).toBe('3017620422003')
  expect(cleanBarcode(' 3 017620 422003 ')).toBe('3017620422003')
  expect(cleanBarcode('96385074')).toBe('96385074')
  expect(cleanBarcode('036000291452')).toBe('0036000291452')
  expect(cleanBarcode('3017620422004')).toBe(null) // wrong last digit
  expect(cleanBarcode('301762042200')).toBe(null) // a digit missing
  expect(cleanBarcode('0000000000000')).toBe(null)
  expect(cleanBarcode('hello')).toBe(null)
})

test('fills in the food form from a product', () => {
  const draft = draftFromProduct({
    product_name: 'Nutella', brands: 'Ferrero, Nutella', serving_quantity: '15', serving_quantity_unit: 'g',
    nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, salt_100g: 0.10675 },
  })
  expect(draft).toMatchObject({ name: 'Nutella, Ferrero', kcal: '539', protein: '6.3', carbs: '57.5', fat: '30.9', salt: '0.11', portionGrams: '15' })
})

test('uses kJ and sodium when needed, and leaves missing values unknown', () => {
  const draft = draftFromProduct({ product_name: 'Miso', nutriments: { energy_100g: 837, sodium_100g: '4.8', fat_100g: 0 } })
  expect(draft).toMatchObject({ name: 'Miso', kcal: '200', salt: '12', fat: '0', protein: '', carbs: '', portionGrams: '' })
  expect(draftFromProduct({}).kcal).toBe('')
})
