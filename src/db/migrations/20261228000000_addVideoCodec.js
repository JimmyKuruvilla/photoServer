export const up = function (knex) {
  return knex.raw(`
    ALTER TABLE media ADD COLUMN video_codec TEXT;
  `);
};

export const down = function (knex) {
  return knex.raw(`
    ALTER TABLE media DROP COLUMN video_codec;
  `);
};
