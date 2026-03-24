export type HomeCategoryValue = string | string[] | null | undefined;

const normalizeCategoryToken = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

export const toCategoryNames = (categoryName: HomeCategoryValue): string[] => {
  if (Array.isArray(categoryName)) {
    return categoryName
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  }

  if (typeof categoryName === 'string') {
    const trimmed = categoryName.trim();
    return trimmed ? [trimmed] : [];
  }

  return [];
};

export const getPrimaryCategoryName = (categoryName: HomeCategoryValue): string | null => {
  const categories = toCategoryNames(categoryName);
  return categories[0] || null;
};

export const formatCategoryNames = (categoryName: HomeCategoryValue): string => {
  const categories = toCategoryNames(categoryName);
  return categories.length > 0 ? categories.join(', ') : 'Sin categoría';
};

export const categoryNamesMatch = (
  categoryName: HomeCategoryValue,
  selectedCategory: string | null | undefined
): boolean => {
  if (!selectedCategory) return false;

  const normalizedSelected = normalizeCategoryToken(selectedCategory);
  if (!normalizedSelected) return false;

  return toCategoryNames(categoryName).some(
    (item) => normalizeCategoryToken(item) === normalizedSelected
  );
};
