create extension if not exists "pgcrypto";

CREATE TABLE users(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email text not null,
    password_hash text not null,
    display_name text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint user_email_unique UNIQUE(email),
    constraint user_email_format_check check (email ~*'^[^@]+@[^@]+\.[^@]+$') 
);

create index user_email_idx on users (email);

CREATE TABLE refresh_tokens(
    id UUID primary key default gen_random_uuid(),
    user_id UUID not null references users(id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null ,
    token_hash text not null
);

create index refresh_token_user_id_idx on refresh_tokens (user_id);
create index refresh_token_expires_at_idx on refresh_tokens (expires_at);

CREATE TABLE notes(
    id UUID primary key default gen_random_uuid(),
    owner_id UUID not null references users(id) on delete cascade,
    title text not null default '',
    content text not null default '',
    color text not null default 'default',
    is_pinned boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint notes_color_check check(
        color in ('default','yellow','green','blue','pink','purple')
    )
);

create index notes_owner_updated_idx on notes (owner_id , updated_at  desc);
create index notes_owner_pinned_idx on notes (owner_id) where is_pinned=true;
create index notes_search_idx on notes using GIN (
    to_tsvector('english',coalesce(title,'') || '' || coalesce(content,''))
);

CREATE TABLE note_shares(
    id UUID primary key default gen_random_uuid(),
    note_id UUID not null references notes(id) on delete cascade,
    shared_with_user_id UUID not null references users(id) on delete cascade,
    shared_by_user_id UUID references users(id) on delete set null,
    created_at timestamptz not null default now(),
    constraint note_shares_unique unique (note_id,shared_with_user_id) 
);

create index note_shares_with_idx on note_shares (shared_with_user_id);
create index note_shares_note_id_idx on note_shares (note_id);

CREATE TABLE note_images(
    id UUID primary key default gen_random_uuid(),
    note_id UUID not null references notes(id) on delete cascade,
    blob_url text not null,
    file_name text not null,
    mime_type text not null,
    size_bytes integer not null,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    
    constraint note_images_blob_url_unique unique (blob_url),
    constraint note_images_mime_check check (mime_type like 'image/%'),
    constraint note_images_size_check check (size_bytes > 0 and size_bytes <= 5242880)
);

create index note_images_note_id_idx on note_images (note_id , sort_order);

alter table notes enable row level security;
alter table note_shares enable row level security;
alter table note_images enable row level security;

create policy notes_select on notes for select using(
    owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    or exists(
        select 1 from note_shares ns
        where ns.note_id = notes.id
        and ns.shared_with_user_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    )
);

create policy notes_insert on notes for insert with check(
    owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
);

create policy notes_update on notes for update using(
    owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
);

create policy notes_delete on notes for delete using(
    owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
);

create policy note_shares_select on note_shares for select using (
    shared_with_user_id = NULLIF(current_setting('app.user_id',true),'')::uuid

    or exists(
        select 1 from notes n
        where n.id = note_shares.note_id
        and n.owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    )
);

create policy note_shares_insert on note_shares for insert with check(
    exists(
        select 1 from notes n
        where n.id = note_shares.note_id
        and n.owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    )
);

create policy note_shares_delete on note_shares for delete using(
    exists(
        select 1 from notes n
        where n.id= note_shares.note_id
        and n.owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    )
);

create policy note_images_select on note_images for select using(
    exists(
        select 1 from notes n
        where n.id = note_images.note_id
        and(
            n.owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
            or exists(
                select 1 from note_shares ns 
                where ns.note_id = n.id
                and ns.shared_with_user_id = NULLIF(current_setting('app.user_id',true),'')::uuid
            )
        )
    )
);

create policy note_images_insert on note_images for insert with check(
    exists(
        select 1 from notes n 
        where n.id = note_images.note_id
        and n.owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    )
);

create policy note_images_delete on note_images for delete using(
    exists(
        select 1 from notes n
        where n.id = note_images.note_id
        and n.owner_id = NULLIF(current_setting('app.user_id',true),'')::uuid
    )
);