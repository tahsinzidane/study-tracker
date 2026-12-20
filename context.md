1. Full Project Context
  
  Tech Stack & Setup
  
  • Framework & Language: Expo SDK 58 (~58.1.3), React Native 0.88.2, React 19.3.0, TypeScript ~6. 
  0.3 (strict: true, path aliases @/* → ./src/*, @/assets/* → ./assets/* in tsconfig.json).        
  • Navigation: expo-router (~58.1.0) with experiments.typedRoutes: true and experiments.          
  reactCompiler: true in app.json:60-63. Routes live under src/app/.                               
  • Package Manager: Yarn 1 (yarn.lock).                                                           
  • Local Storage: @react-native-async-storage/async-storage (2.2.0) via src/storage/keys.ts,      
  src/storage/studyStore.ts, and src/storage/todoStore.ts. SQLite is not installed or used.        
  • Connectivity & Pickers: @react-native-community/netinfo (12.0.1) for reconnect sync; @react-   
  native-community/datetimepicker (9.2.1) for native routine time picking.
  • Backend / Auth / Push: @supabase/supabase-js (^2.120.0) + react-native-url-polyfill in         
  src/lib/supabase.ts (AsyncStorage session persistence with SSR typeof window === 'undefined'     
  guard). Push/local reminders use expo-notifications, expo-device, expo-constants, a Supabase     
  schema/cron migration (supabase/migrations/20261215000000_block3_todos_routines_push.sql), and an
  Edge Function (supabase/functions/daily-routine-notifications/index.ts).                         
  • Repo State: Commits only cover Block 1 (38d6cae, f904755, 3f600cb). All Block 2 (Home) and     
  Block 3 (Todos/Routine/Push) changes are currently uncommitted in the working tree.
  ──────
  Visual & UI System
  
  • Manga Palette (src/theme/colors.ts): Strictly monochrome — paper #F8F6F1, panel #FFFFFF, ink   
  #0D0D0D, inkSoft #4A4A4A, inkFaint #8C8A84, paperPressed #EDEAE3. Single exception: highlighter  
  #FEF08A (student highlighter yellow) used only on the next upcoming routine item.
  • Borders, Shadows & Texture (src/theme/shadows.ts, src/components/HalftoneView.tsx): 2px solid  
  #0D0D0D (panelBorder), zero-blur offset hardShadow (3,3 on iOS/web, elevation: 4 on Android) and 
  hardShadowSm (2,2, elevation: 3), collapsing to noShadow + translateX/translateY sink on press   
  (src/components/Button.tsx, src/components/IconButton.tsx, src/components/MangaPill.tsx,         
  src/components/FixedAddButton.tsx). HalftoneView builds dot-grid textures from plain Views.      
  • Typography (src/theme/typography.ts): Space Mono (SpaceMono_400Regular, SpaceMono_700Bold)     
  loaded in src/app/_layout.tsx:17-22, with presets title, heading, label, body, bodySoft, button, 
  caption, and display.
  • Icons (src/icons/Icon.tsx, src/icons/glyphs.ts): remixicon TTF loaded once via useFonts and    
  rendered through <Icon name="..." /> using mapped hex codepoints.
  • Bottom Navigation Bar (src/app/(tabs)/\_layout.tsx/_layout.tsx)): Uses Tabs from expo-         
  router/js-tabs, icon-only (tabBarShowLabel: false, title kept for accessibility), 2px ink top    
  border, #F8F6F1 background, height: 58 + insets.bottom:
      • index (Home): home-5-line / home-5-fill
      • todos (Todos): checkbox-line / checkbox-fill
      • lobby (Lobby): group-2-line / group-2-fill
  • Top Header & 3-Dot Menu (src/components/ScreenHeader.tsx, src/components/OverflowMenu.tsx):    
  Safe-area top bar with 2px ink bottom border, 3×3 HalftoneView (or back button when onBack is    
  set), uppercase title, and more-2-fill 3-dot menu opening a hard-shadowed modal dropdown with    
  Profile (/profile), Settings (/settings), and Logout (signOut()).
  ──────
  Implemented Screens & Features
  
  • Auth & App Shell:                                                                              
      • src/app/_layout.tsx + src/auth/AuthProvider.tsx: holds splash screen until fonts and       
      persisted Supabase session resolve; auto-redirects signed-out users to /(auth)/login and     
      signed-in users to /(tabs). Also initializes foreground notification handling and deep-links 
      tapped notifications with routineId/url to /(tabs)/todos.                                    
      • login.tsx/login.tsx) & signup.tsx/signup.tsx): email/password auth with confirmation-email 
      fallback screen.                                                                             
      • src/app/profile.tsx & src/app/settings.tsx: stack screens accessible from OverflowMenu.    
  • Home Screen (src/app/(tabs)/index.tsx/index.tsx), src/hooks/useStudyData.ts,                   
  src/hooks/useFocusTimer.ts):                                                                     
      • Offline-first: All study data (@study/subjects, @study/goal_minutes, @study/sessions,      
      @study/timer) is stored locally in AsyncStorage with zero server calls.                      
      • Today's Progress: Displays todaySeconds, editable daily goal (defaults to 180 min / 3h 00m,
      clamped 5–1440 min), consecutive-day StreakBadge (counts back from today, or yesterday if    
      today has no sessions yet), ProgressBar, session count, and raw percentage.                  
      • Subjects & Focus Timer: Starts with [] subjects (migrates away legacy seeded               
      Study/Math/History/Coding if no sessions exist). Horizontal MangaPill selector + ADD pill    
      (case-insensitive duplicate check, max 20 chars; pill label shows first 8 chars + ellipsis if  
      longer, full name kept in data) + 400ms long-press delete confirmation modal
      (blocks deletion if that subject holds running or unsaved elapsed timer seconds; keeps past  
      logged sessions). Timer persists { subjectId, startedAt, accumulatedSec, running } across    
      background/app kill and updates on AppState active.                                          
      • Fullscreen Focus Mode (src/components/FocusModeOverlay.tsx): Full-bleed modal opened via   
      fullscreen-line and minimized via fullscreen-exit-line (timer stays running). Shows TODAY'S  
      TOTAL (liveTodaySeconds = todaySeconds + running elapsedSec), CURRENT SESSION (active subject
      pill + HH:MM:SS timer), and synced Start/Pause + Finish & Save controls.                     
      • Today's Study Log (src/components/SessionRow.tsx): Lists todaySessions newest-first with   
      subject badge, duration, completion time, and delete action.                                 
  • Todos Screen (src/app/(tabs)/todos.tsx/todos.tsx), src/hooks/useTodos.ts, src/lib/todoSync.ts, 
  src/lib/notifications.ts, src/lib/routineTime.ts):                                               
      • Top Tabs (src/components/TodoTopTabs.tsx): Tasks (with remaining count) and Routine (with  
      total count).                                                                                
      • Pinned Add Flow: FixedAddButton pinned bottom-right outside FlatList, opening              
      src/components/AddTaskModal.tsx or src/components/AddRoutineModal.tsx (native DateTimePicker 
      on iOS/Android; validated 24h HH:mm text Input on web).                                      
      • Tasks (src/components/TaskRow.tsx): Tap toggles isDone; 400ms long-press opens delete modal
      (removes locally + queues Supabase delete).                                                  
      • Routine (src/components/RoutineRow.tsx): Sorted by timeOfDay (HH:mm). Next upcoming active 
      routine (getNextRoutineId, ticking every 30s and wrapping to tomorrow's first if all today's   
      are past) gets #FEF08A (colors.highlighter) fill and a NEXT UP badge. Long-press (400ms) opens 
      a ROUTINE OPTIONS modal with Edit and Delete: Edit reuses AddRoutineModal (title, time,       
      reminder_enabled) and syncs via useTodos.editRoutine (cancel + reschedule notification, save  
      local, queue Supabase upsert); Delete confirms, deletes locally, cancels the scheduled local  
      notification, and queues Supabase delete. Add flow includes a DAILY REMINDER toggle (on both  native and web; default ON).                                             
      • Hybrid Reminders & Sync: Local-first AsyncStorage (@study/tasks, @study/daily_routines,    
      @study/sync_outbox, @study/push_token) with an outbox flushed on mutation, mount, NetInfo      
      reconnect, and AppState foreground, plus LWW merge (syncFromRemote). Schedules exact local   
      DAILY notifications on-device (daily-routines Android channel) and reconciles schedules on   
      sync. Server backup via pg_cron (* * * * *) → Edge Function daily-routine-notifications →    
      Expo Push API (push_tokens), respecting each routine's reminder_enabled flag. Shows an       
      inline warning banner on the Routine tab when notification permissions are 'denied'.        
  • Lobby & Placeholders / WIP Areas:                                                              
      • lobby.tsx/lobby.tsx): Placeholder ("Study rooms are coming soon") with a disabled Join a   
      room button.                                                                                 
      • src/app/settings.tsx: Lists Notifications: Coming soon and Focus sounds: Coming soon (no   
      interactive settings yet).                                                                   
      • src/app/profile.tsx: Hardcoded "READER" title with read-only account info.                 
                                                                                                   
  ──────                                                                                           
  Env Vars, Checks, & Bugs / Missing Pieces                                                        
                                                                                                   
  • Environment Variables:                                                                         
      • Client (.env.example / .env): EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY.     
      • Server / Edge Function (supabase/functions/daily-routine-notifications/index.ts):          
      CRON_SECRET (paired with Vault secret cron_secret), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, 
      optional EXPO_ACCESS_TOKEN, optional SERVER_PUSH_ENABLED.                                    
  • Checks Run:                                                                                    
      • yarn typecheck (tsc --noEmit): passed (exit code 0).                                       
      • yarn lint (expo lint): blocked inside sandbox because Expo CLI telemetry tried to mkdir    
      '/home/tahsinzidane/.expo'.                                                                  
  • Bugs, Placeholders, & Gaps Found:                                                              
      1. Bug in Edge Function claim query                                                          
      (supabase/functions/daily-routine-notifications/index.ts:125-131): .neq('last_notified_date',
      zoned.ymd) excludes rows where last_notified_date IS NULL (SQL NULL <> '...' evaluates to    
      unknown/false). Brand-new routines will never be claimed or sent by the server backup push   
      unless changed to allow NULL (e.g., .or(...)).                                               
      2. Unconfigured EAS / Supabase Project Placeholders:                                         
          • app.json:56 still has "url": "https://u.expo.dev/REPLACE_WITH_EAS_PROJECT_ID" and no   
          extra.eas.projectId, which disables both EAS OTA updates and registerPushToken() in      
          src/lib/notifications.ts:114-117.                                                        
          • supabase/migrations/20261215000000_block3_todos_routines_push.sql:162 still has        
          <PROJECT_REF> in the pg_cron URL.                                                        
      3. Local Storage Not Scoped or Cleared Across Users: src/storage/studyStore.ts and           
      src/storage/todoStore.ts use global AsyncStorage keys without a userId namespace, and        
      signOut() in src/auth/AuthProvider.tsx:81-83 does not clear local tasks/routines/study       
      logs/outbox or cancel scheduled local notifications. Switching accounts on the same device   
      will leak local study data and potentially flush/cancel the previous user's queued items.    
      4. Midnight Key Refresh in useStudyData (src/hooks/useStudyData.ts:134): todayKey =          
      toDateKey() is computed at render without an AppState/midnight trigger, so keeping Home open 
      overnight won't roll over todaySessions/todaySeconds/streak until a state change triggers a  
      re-render.
      5. Settings Copy Mismatch: src/app/settings.tsx:12 still displays Notifications: Coming soon 
      even though routine notifications are implemented in Block 3.