#!/bin/bash
cd /c/AgentStudio/scratch/catrig
until [ -f queue_done.txt ]; do sleep 5; done
python paint_cats.py cats artist head earL earR tail pawL pawR > log_artist2.txt 2>&1 &
python paint_cats.py cats narrator desk > log_narrator2.txt 2>&1 &
wait
echo DONE2 > queue2_done.txt
