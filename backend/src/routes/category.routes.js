const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Category } = require('../models/Category');

const router = Router();

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  module: z.enum(['income', 'expense', 'house', 'marriage', 'other']),
  subcategories: z.array(z.string().trim().min(1)).default([]),
  icon: z.string().default('tag'),
  color: z.string().default('#0755E9'),
});

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const filter = { workspaceId: req.workspace.id };
  if (req.query.module) filter.module = req.query.module;

  const categories = await Category.find(filter).sort({ isSystem: -1, name: 1 }).lean();
  res.json({ success: true, data: categories });
});

router.post('/', requireWorkspace('member'), validateBody(categorySchema), async (req, res) => {
  const category = await Category.create({
    ...req.body,
    workspaceId: req.workspace.id,
    isSystem: false,
    createdBy: req.user.id,
  });
  res.status(201).json({ success: true, data: category });
});

router.patch('/:id', requireWorkspace('member'), validateBody(categorySchema.partial()), async (req, res) => {
  const updated = await Category.findOneAndUpdate(
    { _id: req.params.id, workspaceId: req.workspace.id },
    req.body,
    { new: true }
  );
  if (!updated) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  res.json({ success: true, data: updated });
});

router.delete('/:id', requireWorkspace('admin'), async (req, res) => {
  const cat = await Category.findOne({ _id: req.params.id, workspaceId: req.workspace.id });
  if (!cat) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  await cat.deleteOne();
  res.json({ success: true, message: 'Category deleted' });
});

module.exports = router;
