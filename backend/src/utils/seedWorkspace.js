const { Category } = require('../models/Category');

const DEFAULT_CATEGORIES = [
  { name: 'Salary', module: 'income', icon: 'briefcase', color: '#10B981' },
  { name: 'Business Income', module: 'income', icon: 'building-2', color: '#0755E9' },
  { name: 'Freelance Income', module: 'income', icon: 'laptop', color: '#6366F1' },
  { name: 'Investment Income', module: 'income', icon: 'trending-up', color: '#0EA5E9' },
  { name: 'Rental Income', module: 'income', icon: 'home', color: '#14B8A6' },
  { name: 'Other Income', module: 'income', icon: 'plus-circle', color: '#64748B' },

  { name: 'Food & Dining', module: 'expense', icon: 'utensils', color: '#F59E0B' },
  { name: 'Shopping', module: 'expense', icon: 'shopping-bag', color: '#EC4899' },
  { name: 'Travel', module: 'expense', icon: 'plane', color: '#06B6D4' },
  { name: 'Medical', module: 'expense', icon: 'heart-pulse', color: '#EF4444' },
  { name: 'Education', module: 'expense', icon: 'graduation-cap', color: '#8B5CF6' },
  { name: 'Bills', module: 'expense', icon: 'file-text', color: '#F97316' },
  { name: 'Entertainment', module: 'expense', icon: 'film', color: '#A855F7' },
  { name: 'Transportation', module: 'expense', icon: 'car', color: '#3B82F6' },
  { name: 'Other', module: 'expense', icon: 'tag', color: '#64748B' },

  { name: 'Groceries', module: 'house', icon: 'shopping-cart', color: '#10B981' },
  { name: 'Electricity', module: 'house', icon: 'zap', color: '#F59E0B' },
  { name: 'Water', module: 'house', icon: 'droplet', color: '#0EA5E9' },
  { name: 'Rent', module: 'house', icon: 'home', color: '#0755E9' },
  { name: 'Internet', module: 'house', icon: 'wifi', color: '#6366F1' },
  { name: 'Gas', module: 'house', icon: 'flame', color: '#F97316' },
  { name: 'Maintenance', module: 'house', icon: 'wrench', color: '#64748B' },
  { name: 'Furniture', module: 'house', icon: 'sofa', color: '#8B5CF6' },
  { name: 'Household Shopping', module: 'house', icon: 'shopping-bag', color: '#EC4899' },
  { name: 'Other Household', module: 'house', icon: 'package', color: '#475569' },

  { name: 'Venue', module: 'marriage', icon: 'landmark', color: '#EC4899' },
  { name: 'Catering', module: 'marriage', icon: 'utensils-crossed', color: '#F59E0B' },
  { name: 'Jewellery', module: 'marriage', icon: 'gem', color: '#EAB308' },
  { name: 'Clothing', module: 'marriage', icon: 'shirt', color: '#8B5CF6' },
  { name: 'Photography', module: 'marriage', icon: 'camera', color: '#0EA5E9' },
  { name: 'Decorations', module: 'marriage', icon: 'sparkles', color: '#F43F5E' },
  { name: 'Transportation', module: 'marriage', icon: 'car', color: '#3B82F6' },
  { name: 'Gifts', module: 'marriage', icon: 'gift', color: '#10B981' },
  { name: 'Accommodation', module: 'marriage', icon: 'bed', color: '#6366F1' },
  { name: 'Other Wedding', module: 'marriage', icon: 'heart', color: '#64748B' },

  { name: 'Business Operations', module: 'other', subcategories: ['Software', 'Marketing', 'Office'], icon: 'briefcase', color: '#0755E9' },
  { name: 'Charity & Zakat', module: 'other', subcategories: ['Donations', 'Community'], icon: 'hand-heart', color: '#10B981' },
  { name: 'Miscellaneous', module: 'other', subcategories: ['General'], icon: 'layers', color: '#64748B' },
];

async function seedDefaultCategories(workspaceId, userId) {
  const docs = DEFAULT_CATEGORIES.map((c) => ({
    workspaceId,
    name: c.name,
    module: c.module,
    subcategories: c.subcategories || [],
    icon: c.icon,
    color: c.color,
    isSystem: true,
    createdBy: userId,
  }));

  await Category.insertMany(docs, { ordered: false }).catch(() => {});
}

module.exports = { seedDefaultCategories };
