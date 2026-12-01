#!/bin/bash
cd /c/AgentStudio/scratch/catrig
run() { for a in "$@"; do python paint_cats.py cats $a > log_$a.txt 2>&1; done; }
run producer writer factchecker &
run storyboarder archivist sound &
run editor inspector packager &
wait
echo ALLDONE > queue_done.txt
