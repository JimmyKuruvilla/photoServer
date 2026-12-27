import express, { NextFunction, Request, Response } from 'express';
import { searchOnMetadata } from '../../db.ts';
import { getDb } from '../../db/initDb.ts';
import { constructMediaListingsFromDb } from '../../services/listings.ts';
import { parseQuery, SUPPORTED_METADATA } from '../../services/metadata.ts';
import { ListingsPage } from '../../templates/listings.ts';
import { NotFoundPage } from '../../templates/notFound.ts';
const db = await getDb();
export const metadataRouter = express.Router();
/**
 * Unified search endpoint: `search` matches either a tag or the AI long description.
 * It also supports the existing field-specific metadata filters.
 * Returns the list of supported metadata when the query is empty.
 */
metadataRouter.get('/metadata', async (req: Request, res: Response, next: NextFunction) => {
  const { search: searchValue, ...metadataQuery } = req.query
  const search = parseQuery(metadataQuery)
  const unifiedSearch = typeof searchValue === 'string' ? searchValue.trim() : ''
  const hasMetadataFilters = Object.values(search).some(fields => Object.keys(fields).length > 0)
  try {
    if (unifiedSearch || hasMetadataFilters) {
      const dbItems = await searchOnMetadata(db, search.textSearch, search.nonTextSearchFields, unifiedSearch);
      if (unifiedSearch && req.get('accept')?.includes('application/json')) {
        res.json({ found: dbItems.length > 0 });
        return;
      }
      const listings = constructMediaListingsFromDb(dbItems);
      res.send(listings.media.length ? ListingsPage(listings as any) : NotFoundPage(unifiedSearch || search));
    } else {
      res.json(SUPPORTED_METADATA)
    }
  }
  catch (e: any) {
    res.status(404).send({ error: e.message });
    // next?
    return;
  }
});

