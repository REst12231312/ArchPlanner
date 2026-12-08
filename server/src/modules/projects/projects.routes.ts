import { Router, type RequestHandler } from 'express';
import { getAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import type { Db } from '../../shared/db.js';
import type { Sessions } from '../auth/session.js';
import { dashboard } from '../dashboard/dashboard.service.js';
import { saveDesignSchema } from './design.js';
import {
  createProjectSchema,
  createRoomSchema,
  projectQuerySchema,
  updateProjectSchema,
  updateRoomSchema,
} from './projects.schema.js';
import { projectsService } from './projects.service.js';

export const projectsRouter = (db: Db, sessions: Sessions) => {
  const router = Router();
  const manage: RequestHandler[] = [requireAuth(sessions), requirePermission('projects:manage')];

  router.get('/dashboard', ...manage, async (req, res) => {
    res.json(await dashboard(db, getAuth(req)));
  });

  router.get('/projects', ...manage, async (req, res) => {
    res.json(await projectsService(db, getAuth(req)).list(projectQuerySchema.parse(req.query)));
  });

  router.get('/projects/:id', ...manage, async (req, res) => {
    res.json(await projectsService(db, getAuth(req)).get(req.params.id));
  });

  router.post('/projects', ...manage, async (req, res) => {
    const input = createProjectSchema.parse(req.body);
    res.status(201).json({ project: await projectsService(db, getAuth(req)).create(input) });
  });

  router.post('/projects/:id/duplicate', ...manage, async (req, res) => {
    const project = await projectsService(db, getAuth(req)).duplicate(req.params.id);
    res.status(201).json({ project });
  });

  router.patch('/projects/:id', ...manage, async (req, res) => {
    const input = updateProjectSchema.parse(req.body);
    res.json({ project: await projectsService(db, getAuth(req)).update(req.params.id, input) });
  });

  router.post('/projects/:id/rooms', ...manage, async (req, res) => {
    const input = createRoomSchema.parse(req.body);
    const room = await projectsService(db, getAuth(req)).createRoom(req.params.id, input);
    res.status(201).json({ room });
  });

  router.put('/rooms/:id/design', ...manage, async (req, res) => {
    const input = saveDesignSchema.parse(req.body);
    res.json({ room: await projectsService(db, getAuth(req)).saveDesign(req.params.id, input) });
  });

  router.patch('/rooms/:id', ...manage, async (req, res) => {
    const input = updateRoomSchema.parse(req.body);
    res.json({ room: await projectsService(db, getAuth(req)).updateRoom(req.params.id, input) });
  });

  return router;
};
