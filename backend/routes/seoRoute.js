import express from 'express';
import { getSitemap, getRobots } from '../controllers/seoController.js';

const seoRouter = express.Router();

seoRouter.get('/sitemap.xml', getSitemap);
seoRouter.get('/robots.txt', getRobots);

export default seoRouter;
