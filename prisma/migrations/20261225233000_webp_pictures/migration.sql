-- Personal pictures are saved as WebP. JPEG stays allowed for browsers that can't make WebP (Safari) and for older pictures.
update storage.buckets set allowed_mime_types = array['image/webp', 'image/jpeg'] where id = 'heroes';
