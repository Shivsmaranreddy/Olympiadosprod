-- OlympiadOS Migration 0003: Private Storage Buckets & Storage RLS
-- Status: PROPOSED — Review and validate before applying to Supabase.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'olympiados-documents',
  'olympiados-documents',
  false,
  52428800, -- 50 MB limit per file
  array['application/pdf', 'text/csv', 'application/json', 'image/png', 'image/jpeg']
)
on conflict (id) do nothing;

-- Object path convention: {auth.uid()}/{competition_code}/{document_uuid}.pdf
-- Enforces strict per-user folder isolation in Supabase Storage.

create policy "docs_select_own_folder" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'olympiados-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "docs_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'olympiados-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "docs_update_own_folder" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'olympiados-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'olympiados-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "docs_delete_own_folder" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'olympiados-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
