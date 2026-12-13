# Sudoku

Sudoku is a puzzle game. It deals a playable board, marks conflicts, and plays short sounds as you fill the grid.

The window and board are described in `ui/ui/ui.ui`. The rules and play live in `ui/ui/sudoku.js`.

## Building

This repository describes the application. It does not contain a native toolkit. [Marino Framework](https://github.com/Marinoland/marino-framework) reads `sudoku.mfproj` and builds the Linux, Windows, Android, and Web applications from these files. Clone that repository and set `MARINO_FRAMEWORK_HOME` to it.

From the framework directory:

```sh
./bin/marino_build linux "$HOME/code/marino_apps/sudoku"
./bin/marino_run linux "$HOME/code/marino_apps/sudoku"
```

Use `windows`, `android`, or `web` in place of `linux`. On Windows, run `bin\marino_build.bat` and `bin\marino_run.bat` the same way.
