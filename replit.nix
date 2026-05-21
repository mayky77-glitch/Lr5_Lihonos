{ pkgs }: {
  # Список системных пакетов, которые Replit установит в окружение проекта.
  deps = [
    # Обертка Replit для запуска Python 3.10.
    pkgs.replitPackages.prybar-python310
    # Утилита Replit для более удобного вывода ошибок в терминале.
    pkgs.replitPackages.stderred
  ];
}
