/* Single source for catalogue options used by the shop and the admin forms. */
export const PRODUCT_CATEGORIES = [
  { value: 'Shoes', label: 'Shoes & Footwear' },
  { value: 'Electronics', label: 'Electronics' },
  { value: 'Phones', label: 'Phones & Smartphones' },
  { value: 'Laptops', label: 'Laptops & Computers' },
  { value: 'Drinks', label: 'Drinks & Beverages' },
  { value: 'SportFitness', label: 'Sports & Fitness' },
  { value: 'Furniture', label: 'Furniture' },
  { value: 'HomeGarden', label: 'Home & Garden' },
  { value: 'Agriculture', label: 'Agriculture & Food' },
  { value: 'Accessories', label: 'Accessories' },
  { value: 'Bags', label: 'Bags & Luggage' },
  { value: 'Men', label: "Men's Fashion" },
  { value: 'Women', label: "Women's Fashion" },
  { value: 'Baby', label: 'Baby & Kids' },
];

export const categoryLabel = (value) => PRODUCT_CATEGORIES.find((c) => c.value === value)?.label || value || '—';

export const APARTMENT_TYPES = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'studio', label: 'Studio' },
  { value: 'house', label: 'House' },
  { value: 'room', label: 'Single room' },
  { value: 'villa', label: 'Villa' },
  { value: 'commercial', label: 'Commercial space' },
];

export const APARTMENT_STATUSES = [
  { value: 'active', label: 'Active (listed)' },
  { value: 'inactive', label: 'Inactive (hidden)' },
  { value: 'rented', label: 'Rented' },
];

export const APARTMENT_AVAILABILITY = [
  { value: 'now', label: 'Available now' },
  { value: 'soon', label: 'Available soon' },
  { value: 'unavailable', label: 'Not available' },
];

export const COMMON_AMENITIES = [
  'Parking', 'Wi-Fi', 'Water tank', 'Security', 'Furnished', 'Balcony', 'Air conditioning',
  'Generator / backup power', 'Garden', 'Swimming pool', 'Gym', 'Laundry', 'CCTV', 'Pets allowed',
];

export const LOW_STOCK_THRESHOLD = 5;
