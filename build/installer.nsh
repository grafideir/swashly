; Kaldırınca "Windows açılınca başlat" kaydını sil. Güncellemede eski sürümün kaldırıcısı
; --updated ile çalışır: kullanıcının ayarı korunsun diye o zaman silinmez.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Swashly"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Swashly"
  ${endIf}
!macroend
