/* The proportional split (0.7.4 slice 19b, item X20; season_split.h). Pure. */
#include "season_split.h"

int season_split_share(int n, const int *size, int parts, int rows, int *out)
{
    int sum = 0, left = n;
    for (int k = 0; k < parts; k++) sum += size[k];
    if (parts < 2 || sum != rows || n >= rows || n < 2 * parts) return 0;
    for (int k = 0; k < parts; k++) {
        out[k] = size[k] * n / rows;
        left -= out[k];
    }
    for (int k = 0; left > 0; k = (k + 1) % parts, left--) out[k]++;
    for (int k = 0; k < parts; k++)
        if (out[k] < 2) return 0;
    return 1;
}
