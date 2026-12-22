// The kinds of business and kinds of seller the Message library is written for (same list as the main Amuwa Sales Admin).
const INDUSTRIES = [
  ["clothing", "Clothing and saree shop"], ["salon", "Salon and beauty"], ["food", "Restaurant, cafe and sweets"], ["grocery", "Grocery and supermarket"],
  ["health", "Clinic and health"], ["jewellery", "Jewellery"], ["electronics", "Electronics and mobile"], ["education", "Education and coaching"],
  ["fitness", "Gym and fitness"], ["property", "Real estate and construction"], ["auto", "Auto and vehicles"], ["home", "Furniture and home"], ["services", "Professional services"],
];
const CATEGORIES = [
  ["manufacturer", "Manufacturer", "makes the products and sells them to wholesalers, dealers or other businesses"],
  ["wholesaler", "Wholesaler", "buys in bulk and sells to retailers and shops, not to end customers"],
  ["retailer", "Retailer", "sells to end customers in a shop or online"],
];
const industryName = (key) => (INDUSTRIES.find((i) => i[0] === key) || [])[1] || "";
const category = (key) => { const c = CATEGORIES.find((x) => x[0] === key); return c ? { name: c[1], how: c[2] } : null; };
module.exports = { INDUSTRIES, CATEGORIES, industryName, category };
