const Child = require('../models/Child.model');

const ChildrenController = {
  async list(req, res, next) {
    try {
      const children = await Child.findAll(req.parentId);
      res.json({ data: children });
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      const child = await Child.create(req.parentId, req.body);
      res.status(201).json({ data: child });
    } catch (err) { next(err); }
  },

  async get(req, res, next) {
    try {
      const child = await Child.findById(req.params.childId, req.parentId);
      if (!child) return res.status(404).json({ error: 'Child not found' });
      res.json({ data: child });
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      const child = await Child.update(req.params.childId, req.parentId, req.body);
      if (!child) return res.status(404).json({ error: 'Child not found' });
      res.json({ data: child });
    } catch (err) { next(err); }
  },

  async archive(req, res, next) {
    try {
      const result = await Child.archive(req.params.childId, req.parentId);
      if (!result) return res.status(404).json({ error: 'Child not found' });
      res.json({ message: 'Child archived' });
    } catch (err) { next(err); }
  },
};

module.exports = ChildrenController;
