
CREATE POLICY "landing-media public read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'landing-media');

CREATE POLICY "landing-media super admin write"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'landing-media' AND public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "landing-media super admin update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'landing-media' AND public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "landing-media super admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'landing-media' AND public.has_role(auth.uid(), 'super_admin'));
