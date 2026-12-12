    const { error } = await supabase.from('playlists')
      .insert({ owner_id: authUser.id, name, visibility: playlistVisibility })
      .select('id,name,visibility').single()
